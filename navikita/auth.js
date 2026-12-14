(() => {
  // Public browser key only. Never place the Supabase service-role key in website code.
  const SUPABASE_URL = "https://woiwusrwbrsrabswjxal.supabase.co";
  const SUPABASE_KEY = "sb_publishable_5d5lPQEGEYr4475By_3kFw_1zU0VTuS";
  if (!window.supabase?.createClient) {
    document.dispatchEvent(new CustomEvent("navikita-auth-error", { detail: "Library autentikasi tidak dapat dimuat. Periksa koneksi internet lalu muat ulang." }));
    return;
  }
  window.navikitaSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.NAVIKITA_PROFILE_URL = new URL("profile.html", window.location.href).href;
})();