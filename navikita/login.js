(() => {
  const button = document.getElementById("google-login");
  const status = document.getElementById("status");
  const setStatus = message => { if (status) status.textContent = message || ""; };
  document.addEventListener("navikita-auth-error", event => setStatus(event.detail));
  if (!button) return;
  const supabase = window.navikitaSupabase;
  if (!supabase) { setStatus("Layanan login belum siap. Muat ulang halaman."); button.disabled = true; return; }
  supabase.auth.getSession().then(({ data, error }) => {
    if (error) setStatus(error.message);
    else if (data.session) window.location.replace(window.NAVIKITA_PROFILE_URL);
  });
  button.addEventListener("click", async () => {
    button.disabled = true;
    setStatus("Menghubungkan ke Google…");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.NAVIKITA_PROFILE_URL, queryParams: { prompt: "select_account" } }
    });
    if (error) { setStatus("Login gagal: " + error.message); button.disabled = false; }
  });
})();