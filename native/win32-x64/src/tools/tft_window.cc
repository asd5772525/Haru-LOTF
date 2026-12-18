// Haru 1.6.43: TFT "screen click fallback" Windows helpers.
//
// Replaces the resident PowerShell helper (ExecutionPolicy Bypass + base64 C# + Add-Type)
// that 1.6.37-1.6.42 used in src/main/shards/tft-client/screen-click.ts. Same behaviour:
// - find: visible, unowned top-level window of the known TFT processes, prefer UnrealWindow;
//   facts for the 1.6.41 window guard (exe path, Authenticode signature + signer, class,
//   owned / visible / cloaked / iconic / foreground, DWM bounds, client rect, DPI, count).
//   The guard decision itself stays in TypeScript (src/shared/haru/tft-window-guard.ts).
// - grab: only the accept-button region. "window" = PrintWindow(PW_RENDERFULLCONTENT) of
//   this window only; "screen" = BitBlt from the screen, only while TFT is foreground and
//   no other window covers the region. Same-window checks before / after.
// - click: one left click at a point inside the verified window via SendInput (mouse_event
//   fallback); remember cursor + foreground window, bring TFT forward if needed, re-check
//   right before the press, restore cursor and foreground afterwards.
// Slow parts (signature check, PrintWindow, click with its short sleeps) run on the libuv
// thread pool (Napi::AsyncWorker) and are serialised by a mutex, so the Electron main
// thread is never blocked.

#ifndef NOMINMAX
#define NOMINMAX
#endif

#include <windows.h>

#include <dwmapi.h>
#include <softpub.h>
#include <tlhelp32.h>
#include <wincrypt.h>
#include <wintrust.h>

#include <algorithm>
#include <cstdint>
#include <cstring>
#include <cwctype>
#include <mutex>
#include <string>
#include <unordered_map>
#include <vector>

#include "tft_window.h"

#ifndef DWMWA_EXTENDED_FRAME_BOUNDS
#define DWMWA_EXTENDED_FRAME_BOUNDS 9
#endif
#ifndef DWMWA_CLOAKED
#define DWMWA_CLOAKED 14
#endif
#ifndef PW_RENDERFULLCONTENT
#define PW_RENDERFULLCONTENT 0x00000002
#endif

namespace {

std::mutex g_tftMutex;

struct Rc {
  LONG l = 0, t = 0, r = 0, b = 0;
};

Rc MakeRc(LONG l, LONG t, LONG w, LONG h) {
  Rc x;
  x.l = l;
  x.t = t;
  x.r = l + w;
  x.b = t + h;
  return x;
}

bool SameRc(const Rc& a, const Rc& b) {
  return a.l == b.l && a.t == b.t && a.r == b.r && a.b == b.b;
}

HWND ToHwnd(double v) {
  return reinterpret_cast<HWND>(static_cast<intptr_t>(static_cast<int64_t>(v)));
}

double FromHwnd(HWND h) {
  return static_cast<double>(static_cast<int64_t>(reinterpret_cast<intptr_t>(h)));
}

// ---------- DPI ----------

typedef HANDLE(WINAPI* SetThreadDpiAwarenessContextFn)(HANDLE);
typedef UINT(WINAPI* GetDpiForWindowFn)(HWND);

FARPROC User32Proc(const char* name) {
  HMODULE user32 = GetModuleHandleW(L"user32.dll");
  return user32 ? GetProcAddress(user32, name) : nullptr;
}

// Thread-level Per-Monitor v2 (Windows 10 1703+); libuv worker threads otherwise use the
// process default. Returns the previous context so it can be restored.
class DpiScope {
 public:
  DpiScope() {
    fn_ = reinterpret_cast<SetThreadDpiAwarenessContextFn>(User32Proc("SetThreadDpiAwarenessContext"));
    if (fn_) {
      prev_ = fn_(reinterpret_cast<HANDLE>(static_cast<intptr_t>(-4)));  // PER_MONITOR_AWARE_V2
      if (!prev_) prev_ = fn_(reinterpret_cast<HANDLE>(static_cast<intptr_t>(-3)));  // PER_MONITOR_AWARE
    }
  }
  ~DpiScope() {
    if (fn_ && prev_) fn_(prev_);
  }

 private:
  SetThreadDpiAwarenessContextFn fn_ = nullptr;
  HANDLE prev_ = nullptr;
};

UINT DpiOf(HWND h) {
  static GetDpiForWindowFn fn = reinterpret_cast<GetDpiForWindowFn>(User32Proc("GetDpiForWindow"));
  if (!fn) return 96;
  UINT d = fn(h);
  return d ? d : 96;
}

// ---------- window facts ----------

Rc Bounds(HWND h) {
  RECT r{};
  if (FAILED(DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, &r, sizeof(r)))) {
    GetWindowRect(h, &r);
  }
  Rc x;
  x.l = r.left;
  x.t = r.top;
  x.r = r.right;
  x.b = r.bottom;
  return x;
}

bool Cloaked(HWND h) {
  DWORD v = 0;
  if (FAILED(DwmGetWindowAttribute(h, DWMWA_CLOAKED, &v, sizeof(v)))) return false;
  return v != 0;
}

std::wstring ClassOf(HWND h) {
  wchar_t buf[256] = {0};
  int n = GetClassNameW(h, buf, 256);
  return n > 0 ? std::wstring(buf, n) : std::wstring();
}

std::wstring Lower(std::wstring s) {
  for (auto& c : s) c = static_cast<wchar_t>(std::towlower(c));
  return s;
}

std::wstring StripExe(const std::wstring& s) {
  std::wstring l = Lower(s);
  if (l.size() > 4 && l.compare(l.size() - 4, 4, L".exe") == 0) return s.substr(0, s.size() - 4);
  return s;
}

std::wstring FileNameOf(const std::wstring& path) {
  size_t i = path.find_last_of(L"\\/");
  return i == std::wstring::npos ? path : path.substr(i + 1);
}

bool ImagePath(DWORD pid, std::wstring* out) {
  HANDLE ph = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
  if (!ph) return false;
  std::vector<wchar_t> buf(32768);
  DWORD size = static_cast<DWORD>(buf.size());
  BOOL ok = QueryFullProcessImageNameW(ph, 0, buf.data(), &size);
  CloseHandle(ph);
  if (!ok || size == 0) return false;
  out->assign(buf.data(), size);
  return true;
}

// ---------- Authenticode ----------

struct SigInfo {
  bool valid = false;
  std::wstring signer;
};

std::unordered_map<std::wstring, SigInfo> g_sigCache;

bool VerifyEmbeddedSignature(const std::wstring& path) {
  WINTRUST_FILE_INFO file{};
  file.cbStruct = sizeof(file);
  file.pcwszFilePath = path.c_str();

  WINTRUST_DATA data{};
  data.cbStruct = sizeof(data);
  data.dwUIChoice = WTD_UI_NONE;
  data.fdwRevocationChecks = WTD_REVOKE_NONE;
  data.dwUnionChoice = WTD_CHOICE_FILE;
  data.pFile = &file;
  data.dwStateAction = WTD_STATEACTION_VERIFY;
  // no network: cached URL retrieval only, no revocation check (same as 1.6.41: 0x1010)
  data.dwProvFlags = WTD_CACHE_ONLY_URL_RETRIEVAL | WTD_REVOCATION_CHECK_NONE;

  GUID action = WINTRUST_ACTION_GENERIC_VERIFY_V2;
  LONG status = WinVerifyTrust(static_cast<HWND>(INVALID_HANDLE_VALUE), &action, &data);

  data.dwStateAction = WTD_STATEACTION_CLOSE;
  WinVerifyTrust(static_cast<HWND>(INVALID_HANDLE_VALUE), &action, &data);
  return status == ERROR_SUCCESS;
}

std::wstring SignerName(const std::wstring& path) {
  HCERTSTORE store = nullptr;
  HCRYPTMSG msg = nullptr;
  DWORD encoding = 0, contentType = 0, formatType = 0;
  std::wstring name;
  if (!CryptQueryObject(CERT_QUERY_OBJECT_FILE, path.c_str(), CERT_QUERY_CONTENT_FLAG_PKCS7_SIGNED_EMBED,
                        CERT_QUERY_FORMAT_FLAG_BINARY, 0, &encoding, &contentType, &formatType, &store, &msg,
                        nullptr)) {
    return name;
  }
  DWORD size = 0;
  if (CryptMsgGetParam(msg, CMSG_SIGNER_INFO_PARAM, 0, nullptr, &size) && size > 0) {
    std::vector<BYTE> buf(size);
    if (CryptMsgGetParam(msg, CMSG_SIGNER_INFO_PARAM, 0, buf.data(), &size)) {
      auto* si = reinterpret_cast<PCMSG_SIGNER_INFO>(buf.data());
      CERT_INFO ci{};
      ci.Issuer = si->Issuer;
      ci.SerialNumber = si->SerialNumber;
      PCCERT_CONTEXT cert = CertFindCertificateInStore(store, X509_ASN_ENCODING | PKCS_7_ASN_ENCODING, 0,
                                                       CERT_FIND_SUBJECT_CERT, &ci, nullptr);
      if (cert) {
        wchar_t nameBuf[512] = {0};
        DWORD n = CertGetNameStringW(cert, CERT_NAME_SIMPLE_DISPLAY_TYPE, 0, nullptr, nameBuf, 512);
        if (n > 1) name.assign(nameBuf, n - 1);
        CertFreeCertificateContext(cert);
      }
    }
  }
  if (msg) CryptMsgClose(msg);
  if (store) CertCloseStore(store, 0);
  return name;
}

// Cached by path + size + last write time (the PowerShell helper did the same).
SigInfo Signature(const std::wstring& path) {
  WIN32_FILE_ATTRIBUTE_DATA fa{};
  std::wstring key = path;
  if (GetFileAttributesExW(path.c_str(), GetFileExInfoStandard, &fa)) {
    key += L"|" + std::to_wstring(fa.nFileSizeHigh) + L":" + std::to_wstring(fa.nFileSizeLow) + L"|" +
           std::to_wstring(fa.ftLastWriteTime.dwHighDateTime) + L":" +
           std::to_wstring(fa.ftLastWriteTime.dwLowDateTime);
  }
  auto it = g_sigCache.find(key);
  if (it != g_sigCache.end()) return it->second;
  SigInfo s;
  s.valid = VerifyEmbeddedSignature(path);
  s.signer = SignerName(path);
  if (g_sigCache.size() > 32) g_sigCache.clear();
  g_sigCache[key] = s;
  return s;
}

// ---------- find ----------

struct Candidate {
  HWND hwnd = nullptr;
  DWORD pid = 0;
  size_t nameIndex = 0;
  bool unreal = false;
};

struct EnumCtx {
  const std::unordered_map<DWORD, size_t>* pids = nullptr;
  std::unordered_map<DWORD, bool> seen;
  std::vector<Candidate> out;
};

// Mirrors .NET Process.MainWindowHandle: the first visible, unowned top-level window of the process.
BOOL CALLBACK EnumProc(HWND h, LPARAM lp) {
  auto* ctx = reinterpret_cast<EnumCtx*>(lp);
  DWORD pid = 0;
  GetWindowThreadProcessId(h, &pid);
  auto it = ctx->pids->find(pid);
  if (it == ctx->pids->end()) return TRUE;
  if (ctx->seen.count(pid)) return TRUE;
  if (!IsWindowVisible(h) || GetWindow(h, GW_OWNER) != nullptr) return TRUE;
  ctx->seen[pid] = true;
  Candidate c;
  c.hwnd = h;
  c.pid = pid;
  c.nameIndex = it->second;
  c.unreal = ClassOf(h) == L"UnrealWindow";
  ctx->out.push_back(c);
  return TRUE;
}

struct FindResult {
  bool ok = false;
  std::string error;
  HWND hwnd = nullptr;
  DWORD pid = 0;
  std::u16string name, exe, signer, cls;
  bool pathOk = false, isSigned = false, owned = false, visible = false, cloaked = false, iconic = false,
       foreground = false;
  Rc rect, client;
  UINT dpi = 96;
  int count = 0;
};

std::u16string U16(const std::wstring& s) {
  return std::u16string(reinterpret_cast<const char16_t*>(s.data()), s.size());
}

FindResult DoFind(const std::vector<std::wstring>& names) {
  FindResult res;
  std::vector<std::wstring> lowerNames;
  for (const auto& n : names) lowerNames.push_back(Lower(n));

  // process name (exe without .exe) -> configured name index; no process handle needed
  std::unordered_map<DWORD, size_t> pids;
  HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  if (snap == INVALID_HANDLE_VALUE) {
    res.error = "process snapshot failed";
    return res;
  }
  PROCESSENTRY32W pe{};
  pe.dwSize = sizeof(pe);
  if (Process32FirstW(snap, &pe)) {
    do {
      std::wstring base = Lower(StripExe(pe.szExeFile));
      for (size_t i = 0; i < lowerNames.size(); i++) {
        if (base == lowerNames[i]) {
          pids[pe.th32ProcessID] = i;
          break;
        }
      }
    } while (Process32NextW(snap, &pe));
  }
  CloseHandle(snap);
  if (pids.empty()) {
    res.error = "nowindow";
    return res;
  }

  EnumCtx ctx;
  ctx.pids = &pids;
  EnumWindows(EnumProc, reinterpret_cast<LPARAM>(&ctx));
  std::stable_sort(ctx.out.begin(), ctx.out.end(),
                   [](const Candidate& a, const Candidate& b) { return a.nameIndex < b.nameIndex; });

  const Candidate* best = nullptr;
  const Candidate* any = nullptr;
  int count = 0, anyCount = 0;
  for (const auto& c : ctx.out) {
    anyCount++;
    if (!any) any = &c;
    if (!c.unreal) continue;
    count++;
    if (!best) best = &c;
  }
  if (!best) {
    best = any;
    count = anyCount;
  }
  if (!best) {
    res.error = "nowindow";
    return res;
  }

  HWND h = best->hwnd;
  res.ok = true;
  res.hwnd = h;
  res.pid = best->pid;
  res.name = U16(names[best->nameIndex]);
  std::wstring path;
  if (ImagePath(best->pid, &path)) {
    res.pathOk = true;
    res.exe = U16(FileNameOf(path));
    SigInfo s = Signature(path);
    res.isSigned = s.valid;
    res.signer = U16(s.signer);
  }
  res.cls = U16(ClassOf(h));
  res.owned = GetWindow(h, GW_OWNER) != nullptr;
  res.visible = IsWindowVisible(h) != FALSE;
  res.cloaked = Cloaked(h);
  res.iconic = IsIconic(h) != FALSE;
  res.foreground = GetForegroundWindow() == h;
  res.rect = Bounds(h);
  RECT cr{};
  GetClientRect(h, &cr);
  POINT o{0, 0};
  ClientToScreen(h, &o);
  res.client = MakeRc(o.x, o.y, cr.right, cr.bottom);
  res.dpi = DpiOf(h);
  res.count = count;
  return res;
}

// ---------- guard helpers ----------

// Still the same window: exists, same process, same class, visible, not minimized, not cloaked,
// bounds unchanged.
bool Same(HWND h, DWORD pid, const std::wstring& cls, const Rc& expect) {
  if (!IsWindow(h) || !IsWindowVisible(h) || IsIconic(h) || Cloaked(h)) return false;
  DWORD p = 0;
  GetWindowThreadProcessId(h, &p);
  if (p != pid) return false;
  if (ClassOf(h) != cls) return false;
  return SameRc(Bounds(h), expect);
}

// Visible windows above hwnd that overlap the area (ignoring our own process and click-through
// layered overlays). -1 when hwnd was not found in the z-order walk.
int Covering(HWND hwnd, const Rc& area, DWORD selfPid) {
  int n = 0;
  HWND h = GetTopWindow(nullptr);
  int guard = 0;
  while (h != nullptr && h != hwnd && guard++ < 4096) {
    if (IsWindowVisible(h) && !IsIconic(h) && !Cloaked(h)) {
      DWORD p = 0;
      GetWindowThreadProcessId(h, &p);
      LONG ex = GetWindowLongW(h, GWL_EXSTYLE);
      bool clickThrough = (ex & WS_EX_TRANSPARENT) != 0 && (ex & WS_EX_LAYERED) != 0;
      if (p != selfPid && !clickThrough) {
        Rc r = Bounds(h);
        bool overlap = !(r.r <= area.l || r.l >= area.r || r.b <= area.t || r.t >= area.b);
        if (overlap && r.r > r.l && r.b > r.t) n++;
      }
    }
    h = GetWindow(h, GW_HWNDNEXT);
  }
  return h == hwnd ? n : -1;
}

// ---------- capture ----------

struct Dib {
  HDC mem = nullptr;
  HBITMAP bmp = nullptr;
  HGDIOBJ old = nullptr;
  void* bits = nullptr;
  ~Dib() {
    if (old) SelectObject(mem, old);
    if (bmp) DeleteObject(bmp);
    if (mem) DeleteDC(mem);
  }
  bool Create(HDC ref, int w, int h) {
    BITMAPINFO bi{};
    bi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bi.bmiHeader.biWidth = w;
    bi.bmiHeader.biHeight = -h;  // top-down
    bi.bmiHeader.biPlanes = 1;
    bi.bmiHeader.biBitCount = 32;
    bi.bmiHeader.biCompression = BI_RGB;
    mem = CreateCompatibleDC(ref);
    if (!mem) return false;
    bmp = CreateDIBSection(ref, &bi, DIB_RGB_COLORS, &bits, nullptr, 0);
    if (!bmp || !bits) return false;
    old = SelectObject(mem, bmp);
    return true;
  }
};

bool CopyFromScreen(int sx, int sy, int w, int h, std::vector<uint8_t>* out) {
  HDC screen = GetDC(nullptr);
  if (!screen) return false;
  bool ok = false;
  {
    Dib d;
    if (d.Create(screen, w, h) && BitBlt(d.mem, 0, 0, w, h, screen, sx, sy, SRCCOPY)) {
      GdiFlush();
      out->assign(static_cast<uint8_t*>(d.bits), static_cast<uint8_t*>(d.bits) + static_cast<size_t>(w) * h * 4);
      ok = true;
    }
  }
  ReleaseDC(nullptr, screen);
  return ok;
}

// Render only this window (PrintWindow PW_RENDERFULLCONTENT), then keep only the area.
bool PrintRegion(HWND hwnd, const Rc& area, std::vector<uint8_t>* out) {
  RECT wr{};
  if (!GetWindowRect(hwnd, &wr)) return false;
  int ww = wr.right - wr.left, wh = wr.bottom - wr.top;
  int ox = area.l - wr.left, oy = area.t - wr.top;
  int w = area.r - area.l, h = area.b - area.t;
  if (ww <= 0 || wh <= 0 || static_cast<long long>(ww) * wh > 80000000LL || ox < 0 || oy < 0 || ox + w > ww ||
      oy + h > wh) {
    return false;
  }
  HDC screen = GetDC(nullptr);
  if (!screen) return false;
  bool ok = false;
  {
    Dib d;
    if (d.Create(screen, ww, wh) && PrintWindow(hwnd, d.mem, PW_RENDERFULLCONTENT)) {
      GdiFlush();
      out->resize(static_cast<size_t>(w) * h * 4);
      const uint8_t* src = static_cast<const uint8_t*>(d.bits);
      for (int y = 0; y < h; y++) {
        memcpy(out->data() + static_cast<size_t>(y) * w * 4,
               src + (static_cast<size_t>(oy + y) * ww + ox) * 4, static_cast<size_t>(w) * 4);
      }
      ok = true;
    }
  }
  ReleaseDC(nullptr, screen);
  return ok;
}

// ---------- click ----------

bool Button(DWORD flag) {
  INPUT in{};
  in.type = INPUT_MOUSE;
  in.mi.dwFlags = flag;
  return SendInput(1, &in, sizeof(INPUT)) == 1;
}

bool OnTarget(HWND hwnd, int x, int y) {
  POINT pt{x, y};
  if (GetAncestor(WindowFromPoint(pt), GA_ROOT) != hwnd) return false;
  POINT c{};
  if (!GetCursorPos(&c)) return false;
  return c.x == x && c.y == y;
}

// ---------- napi arg helpers ----------

bool ReadInt(const Napi::Object& o, const char* key, LONG* out) {
  Napi::Value v = o.Get(key);
  if (!v.IsNumber()) return false;
  *out = v.As<Napi::Number>().Int32Value();
  return true;
}

bool ReadRect(const Napi::Object& o, const char* key, Rc* out) {
  Napi::Value v = o.Get(key);
  if (!v.IsObject()) return false;
  Napi::Object r = v.As<Napi::Object>();
  LONG l, t, w, h;
  if (!ReadInt(r, "left", &l) || !ReadInt(r, "top", &t) || !ReadInt(r, "width", &w) || !ReadInt(r, "height", &h))
    return false;
  *out = MakeRc(l, t, w, h);
  return true;
}

Napi::Object RectObj(Napi::Env env, const Rc& r) {
  Napi::Object o = Napi::Object::New(env);
  o.Set("left", Napi::Number::New(env, r.l));
  o.Set("top", Napi::Number::New(env, r.t));
  o.Set("width", Napi::Number::New(env, r.r - r.l));
  o.Set("height", Napi::Number::New(env, r.b - r.t));
  return o;
}

Napi::Object ErrObj(Napi::Env env, const std::string& e) {
  Napi::Object o = Napi::Object::New(env);
  o.Set("ok", Napi::Boolean::New(env, false));
  o.Set("error", Napi::String::New(env, e));
  return o;
}

// ---------- workers ----------

class FindWorker : public Napi::AsyncWorker {
 public:
  FindWorker(Napi::Env env, std::vector<std::wstring> names)
      : Napi::AsyncWorker(env), names_(std::move(names)), deferred_(Napi::Promise::Deferred::New(env)) {}
  void Execute() override {
    std::lock_guard<std::mutex> lock(g_tftMutex);
    DpiScope dpi;
    res_ = DoFind(names_);
  }
  void OnOK() override {
    Napi::Env env = Env();
    if (!res_.ok) {
      deferred_.Resolve(ErrObj(env, res_.error));
      return;
    }
    Napi::Object o = Napi::Object::New(env);
    o.Set("ok", Napi::Boolean::New(env, true));
    o.Set("hwnd", Napi::Number::New(env, FromHwnd(res_.hwnd)));
    o.Set("pid", Napi::Number::New(env, res_.pid));
    o.Set("name", Napi::String::New(env, res_.name));
    o.Set("exe", Napi::String::New(env, res_.exe));
    o.Set("pathOk", Napi::Boolean::New(env, res_.pathOk));
    o.Set("signed", Napi::Boolean::New(env, res_.isSigned));
    o.Set("signer", Napi::String::New(env, res_.signer));
    o.Set("cls", Napi::String::New(env, res_.cls));
    o.Set("owned", Napi::Boolean::New(env, res_.owned));
    o.Set("visible", Napi::Boolean::New(env, res_.visible));
    o.Set("cloaked", Napi::Boolean::New(env, res_.cloaked));
    o.Set("iconic", Napi::Boolean::New(env, res_.iconic));
    o.Set("foreground", Napi::Boolean::New(env, res_.foreground));
    o.Set("rect", RectObj(env, res_.rect));
    o.Set("client", RectObj(env, res_.client));
    o.Set("dpi", Napi::Number::New(env, res_.dpi));
    o.Set("count", Napi::Number::New(env, res_.count));
    deferred_.Resolve(o);
  }
  void OnError(const Napi::Error& e) override { deferred_.Reject(e.Value()); }
  Napi::Promise Promise() { return deferred_.Promise(); }

 private:
  std::vector<std::wstring> names_;
  FindResult res_;
  Napi::Promise::Deferred deferred_;
};

class GrabWorker : public Napi::AsyncWorker {
 public:
  GrabWorker(Napi::Env env, HWND hwnd, DWORD pid, std::string mode, Rc expect, Rc area)
      : Napi::AsyncWorker(env),
        hwnd_(hwnd),
        pid_(pid),
        mode_(std::move(mode)),
        expect_(expect),
        area_(area),
        deferred_(Napi::Promise::Deferred::New(env)) {}
  void Execute() override {
    std::lock_guard<std::mutex> lock(g_tftMutex);
    DpiScope dpi;
    int w = area_.r - area_.l, h = area_.b - area_.t;
    if (w <= 0 || h <= 0 || static_cast<long long>(w) * h > 8000000LL) {
      error_ = "bad capture size";
      return;
    }
    std::wstring cls = ClassOf(hwnd_);
    if (!Same(hwnd_, pid_, cls, expect_)) {
      error_ = "window changed before capture";
      return;
    }
    DWORD self = GetCurrentProcessId();
    bool ok = false;
    if (mode_ == "screen") {
      if (GetForegroundWindow() != hwnd_) {
        error_ = "not foreground";
        return;
      }
      int cover = Covering(hwnd_, area_, self);
      if (cover != 0) {
        error_ = cover < 0 ? "z-order unknown" : "covered by " + std::to_string(cover) + " window(s)";
        return;
      }
      ok = CopyFromScreen(area_.l, area_.t, w, h, &px_);
      if (ok && (GetForegroundWindow() != hwnd_ || Covering(hwnd_, area_, self) != 0)) {
        px_.clear();
        error_ = "lost foreground or covered during capture";
        return;
      }
    } else if (mode_ == "window") {
      ok = PrintRegion(hwnd_, area_, &px_);
    } else {
      error_ = "bad mode";
      return;
    }
    if (!ok) {
      px_.clear();
      error_ = "capture failed";
      return;
    }
    if (!Same(hwnd_, pid_, cls, expect_)) {
      px_.clear();
      error_ = "window changed during capture";
      return;
    }
    width_ = w;
    height_ = h;
  }
  void OnOK() override {
    Napi::Env env = Env();
    if (!error_.empty()) {
      deferred_.Resolve(ErrObj(env, error_));
      return;
    }
    Napi::Object o = Napi::Object::New(env);
    o.Set("ok", Napi::Boolean::New(env, true));
    o.Set("width", Napi::Number::New(env, width_));
    o.Set("height", Napi::Number::New(env, height_));
    o.Set("bgra", Napi::Buffer<uint8_t>::Copy(env, px_.data(), px_.size()));
    px_.clear();
    px_.shrink_to_fit();
    deferred_.Resolve(o);
  }
  void OnError(const Napi::Error& e) override { deferred_.Reject(e.Value()); }
  Napi::Promise Promise() { return deferred_.Promise(); }

 private:
  HWND hwnd_;
  DWORD pid_;
  std::string mode_;
  Rc expect_, area_;
  std::vector<uint8_t> px_;
  int width_ = 0, height_ = 0;
  std::string error_;
  Napi::Promise::Deferred deferred_;
};

class ClickWorker : public Napi::AsyncWorker {
 public:
  ClickWorker(Napi::Env env, HWND hwnd, DWORD pid, int x, int y, Rc expect)
      : Napi::AsyncWorker(env),
        hwnd_(hwnd),
        pid_(pid),
        x_(x),
        y_(y),
        expect_(expect),
        deferred_(Napi::Promise::Deferred::New(env)) {}

  void Execute() override {
    std::lock_guard<std::mutex> lock(g_tftMutex);
    DpiScope dpi;
    std::wstring cls = ClassOf(hwnd_);
    if (!Same(hwnd_, pid_, cls, expect_)) {
      error_ = "window changed before click";
      return;
    }
    if (x_ <= expect_.l || x_ >= expect_.r || y_ <= expect_.t || y_ >= expect_.b) {
      error_ = "point outside window";
      return;
    }
    POINT old{};
    GetCursorPos(&old);
    HWND prev = GetForegroundWindow();
    if (prev != hwnd_) {
      DWORD fpid = 0;
      DWORD fgThread = prev ? GetWindowThreadProcessId(prev, &fpid) : 0;
      DWORD me = GetCurrentThreadId();
      bool att = fgThread != 0 && fgThread != me && AttachThreadInput(me, fgThread, TRUE);
      SetForegroundWindow(hwnd_);
      if (att) AttachThreadInput(me, fgThread, FALSE);
      Sleep(80);
      switched_ = true;
      if (GetForegroundWindow() != hwnd_) {
        error_ = "could not bring TFT to foreground";
        return;
      }
    }
    POINT pt{x_, y_};
    if (GetAncestor(WindowFromPoint(pt), GA_ROOT) != hwnd_) {
      if (switched_ && prev) SetForegroundWindow(prev);
      error_ = "another window covers the button";
      return;
    }
    SetCursorPos(x_, y_);
    Sleep(40);
    // last check right before the press: same window, foreground, cursor on the button, TFT under it
    if (!Same(hwnd_, pid_, cls, expect_) || GetForegroundWindow() != hwnd_ || !OnTarget(hwnd_, x_, y_)) {
      SetCursorPos(old.x, old.y);
      if (switched_ && prev) SetForegroundWindow(prev);
      error_ = "guard failed right before press";
      return;
    }
    method_ = "SendInput";
    if (!Button(MOUSEEVENTF_LEFTDOWN)) {
      method_ = "mouse_event";
      mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
    }
    Sleep(45);
    if (method_ == "SendInput") {
      if (!Button(MOUSEEVENTF_LEFTUP)) mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
    } else {
      mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
    }
    Sleep(60);
    SetCursorPos(old.x, old.y);
    oldX_ = old.x;
    oldY_ = old.y;
    if (switched_ && prev) {
      Sleep(60);
      restored_ = SetForegroundWindow(prev) != FALSE;
    }
  }

  void OnOK() override {
    Napi::Env env = Env();
    if (!error_.empty()) {
      deferred_.Resolve(ErrObj(env, error_));
      return;
    }
    Napi::Object o = Napi::Object::New(env);
    o.Set("ok", Napi::Boolean::New(env, true));
    o.Set("method", Napi::String::New(env, method_));
    o.Set("switchedFocus", Napi::Boolean::New(env, switched_));
    o.Set("restoredFocus", Napi::Boolean::New(env, restored_));
    Napi::Array cur = Napi::Array::New(env, 2);
    cur.Set(static_cast<uint32_t>(0), Napi::Number::New(env, oldX_));
    cur.Set(static_cast<uint32_t>(1), Napi::Number::New(env, oldY_));
    o.Set("cursorRestored", cur);
    deferred_.Resolve(o);
  }
  void OnError(const Napi::Error& e) override { deferred_.Reject(e.Value()); }
  Napi::Promise Promise() { return deferred_.Promise(); }

 private:
  HWND hwnd_;
  DWORD pid_;
  int x_, y_;
  Rc expect_;
  bool switched_ = false, restored_ = false;
  int oldX_ = 0, oldY_ = 0;
  std::string method_;
  std::string error_;
  Napi::Promise::Deferred deferred_;
};

Napi::Value Rejected(Napi::Env env, const char* msg) {
  auto d = Napi::Promise::Deferred::New(env);
  d.Reject(Napi::TypeError::New(env, msg).Value());
  return d.Promise();
}

}  // namespace

Napi::Value FindTftWindowNode(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 1 || !info[0].IsArray()) return Rejected(env, "string[] expected");
  Napi::Array arr = info[0].As<Napi::Array>();
  std::vector<std::wstring> names;
  for (uint32_t i = 0; i < arr.Length(); i++) {
    Napi::Value v = arr.Get(i);
    if (!v.IsString()) continue;
    std::u16string s = v.As<Napi::String>().Utf16Value();
    if (!s.empty()) names.emplace_back(reinterpret_cast<const wchar_t*>(s.data()), s.size());
  }
  if (names.empty()) return Rejected(env, "no process names");
  auto* w = new FindWorker(env, std::move(names));
  Napi::Promise p = w->Promise();
  w->Queue();
  return p;
}

Napi::Value VerifyTftWindowNode(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 3 || !info[0].IsNumber() || !info[1].IsNumber() || !info[2].IsObject()) {
    Napi::TypeError::New(env, "(hwnd, pid, rect) expected").ThrowAsJavaScriptException();
    return Napi::Boolean::New(env, false);
  }
  HWND h = ToHwnd(info[0].As<Napi::Number>().DoubleValue());
  DWORD pid = info[1].As<Napi::Number>().Uint32Value();
  Napi::Object holder = Napi::Object::New(env);
  holder.Set("rect", info[2]);
  Rc expect;
  if (!ReadRect(holder, "rect", &expect)) {
    Napi::TypeError::New(env, "rect expected").ThrowAsJavaScriptException();
    return Napi::Boolean::New(env, false);
  }
  DpiScope dpi;
  return Napi::Boolean::New(env, Same(h, pid, ClassOf(h), expect));
}

Napi::Value GrabTftRegionNode(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 1 || !info[0].IsObject()) return Rejected(env, "options expected");
  Napi::Object o = info[0].As<Napi::Object>();
  Napi::Value hv = o.Get("hwnd"), pv = o.Get("pid"), mv = o.Get("mode");
  Rc rect, area;
  if (!hv.IsNumber() || !pv.IsNumber() || !mv.IsString() || !ReadRect(o, "rect", &rect) ||
      !ReadRect(o, "area", &area)) {
    return Rejected(env, "{ hwnd, pid, mode, rect, area } expected");
  }
  auto* w = new GrabWorker(env, ToHwnd(hv.As<Napi::Number>().DoubleValue()), pv.As<Napi::Number>().Uint32Value(),
                           mv.As<Napi::String>().Utf8Value(), rect, area);
  Napi::Promise p = w->Promise();
  w->Queue();
  return p;
}

Napi::Value ClickTftWindowNode(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 1 || !info[0].IsObject()) return Rejected(env, "options expected");
  Napi::Object o = info[0].As<Napi::Object>();
  Napi::Value hv = o.Get("hwnd"), pv = o.Get("pid");
  LONG x, y;
  Rc rect;
  if (!hv.IsNumber() || !pv.IsNumber() || !ReadInt(o, "x", &x) || !ReadInt(o, "y", &y) ||
      !ReadRect(o, "rect", &rect)) {
    return Rejected(env, "{ hwnd, pid, x, y, rect } expected");
  }
  auto* w = new ClickWorker(env, ToHwnd(hv.As<Napi::Number>().DoubleValue()), pv.As<Napi::Number>().Uint32Value(),
                            static_cast<int>(x), static_cast<int>(y), rect);
  Napi::Promise p = w->Promise();
  w->Queue();
  return p;
}
