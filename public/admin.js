
async function loadAdminData() {
  adminData = await api("/api/admin");

  const settings = adminData.settings || {};

  $("websiteName").value = settings.websiteName || "";
  $("whatsappNumber").value = settings.whatsapp || "";
  $("websiteNotice").value = settings.notice || "";

  renderAdminMembers();
  renderAdminNumbers();
  renderAdminResults();
}
