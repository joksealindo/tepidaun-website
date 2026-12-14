(() => {
  const supabase = window.navikitaSupabase;
  const $ = id => document.getElementById(id);
  const status = $("status");
  const setStatus = message => { if (status) status.textContent = message || ""; };
  document.addEventListener("navikita-auth-error", event => setStatus(event.detail));
  if (!supabase) { setStatus("Layanan profil belum siap. Muat ulang halaman."); return; }
  let profile = null;
  let user = null;
  const detailRows = [
    ["Username", "username"], ["Nomor WhatsApp", "phone"],
    ["Provinsi", "province_name"], ["Kabupaten/Kota", "regency_name"],
    ["Kecamatan", "district_name"], ["Alamat", "full_address"],
    ["Kontak darurat", "emergency_contact_name"],
    ["Hubungan", "emergency_contact_relation"], ["Nomor kontak darurat", "emergency_contact_phone"]
  ];
  const render = () => {
    $("profile-loading").hidden = true;
    $("profile-content").hidden = false;
    $("display-name").textContent = profile.display_name || user.user_metadata?.full_name || "Member NAVIKITA";
    $("email").textContent = user.email || "";
    const avatar = $("avatar");
    avatar.src = profile.avatar_url || user.user_metadata?.avatar_url || "../assets/logo/logo-tepidaun.png";
    $("profile-details").replaceChildren(...detailRows.map(([label,key]) => {
      const row = document.createElement("div"); row.className = "detail-row";
      const name = document.createElement("span"); name.textContent = label;
      const value = document.createElement("strong"); value.textContent = profile[key] || "Belum diisi";
      row.append(name,value); return row;
    }));
    $("field-display-name").value = profile.display_name || "";
    $("field-username").value = profile.username || "";
    $("field-phone").value = profile.phone || "";
    $("field-address").value = profile.full_address || "";
    $("field-emergency-name").value = profile.emergency_contact_name || "";
    $("field-emergency-relation").value = profile.emergency_contact_relation || "";
    $("field-emergency-phone").value = profile.emergency_contact_phone || "";
  };
  const load = async () => {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) { window.location.replace("login.html"); return; }
    user = session.user;
    const { data, error } = await supabase.from("profiles")
      .select("id,display_name,username,avatar_url,phone,province_name,regency_name,district_name,full_address,emergency_contact_name,emergency_contact_relation,emergency_contact_phone")
      .eq("id", user.id).maybeSingle();
    if (error) { $("profile-loading").textContent = "Profil tidak dapat dimuat: " + error.message; return; }
    profile = data || { id: user.id, display_name: user.user_metadata?.full_name || user.user_metadata?.name || "" };
    render();
  };
  $("sign-out").addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setStatus("Gagal keluar: " + error.message);
    else window.location.replace("login.html");
  });
  $("edit-profile").addEventListener("click", () => {
    $("edit-form").hidden = false; $("profile-details").hidden = true; $("profile-actions").hidden = true;
  });
  $("cancel-edit").addEventListener("click", () => {
    $("edit-form").hidden = true; $("profile-details").hidden = false; $("profile-actions").hidden = false; setStatus("");
  });
  $("edit-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true; setStatus("Menyimpan perubahan…");
    const updates = {
      display_name: $("field-display-name").value.trim(),
      username: $("field-username").value.trim() || null,
      phone: $("field-phone").value.trim() || null,
      full_address: $("field-address").value.trim() || null,
      emergency_contact_name: $("field-emergency-name").value.trim() || null,
      emergency_contact_relation: $("field-emergency-relation").value.trim() || null,
      emergency_contact_phone: $("field-emergency-phone").value.trim() || null,
      updated_at: new Date().toISOString()
    };
    if (updates.display_name.length < 2) { setStatus("Nama minimal 2 karakter."); button.disabled = false; return; }
    const { data, error } = await supabase.from("profiles").update(updates).eq("id", user.id)
      .select("id,display_name,username,avatar_url,phone,province_name,regency_name,district_name,full_address,emergency_contact_name,emergency_contact_relation,emergency_contact_phone").single();
    button.disabled = false;
    if (error) { setStatus("Perubahan gagal disimpan: " + error.message); return; }
    profile = data; render(); $("edit-form").hidden = true; $("profile-details").hidden = false; $("profile-actions").hidden = false; setStatus("Profil berhasil diperbarui.");
  });
  $("delete-account").addEventListener("click", async () => {
    const confirmed = window.confirm("Hapus akun NAVIKITA secara permanen? Profil, data perjalanan yang tersimpan di server, dan foto terkait akan dihapus. Tindakan ini tidak dapat dibatalkan.");
    if (!confirmed) return;
    const button = $("delete-account"); button.disabled = true; setStatus("Memproses penghapusan akun…");
    const { data, error } = await supabase.functions.invoke("delete-account", { body: {} });
    if (error || !data?.success) {
      setStatus("Penghapusan akun belum berhasil: " + (error?.message || data?.message || "Server belum mengonfirmasi penghapusan."));
      button.disabled = false; return;
    }
    await supabase.auth.signOut();
    setStatus("Akun NAVIKITA berhasil dihapus.");
    window.setTimeout(() => window.location.replace("./"), 1800);
  });
  load().catch(error => setStatus("Terjadi kesalahan: " + error.message));
})();