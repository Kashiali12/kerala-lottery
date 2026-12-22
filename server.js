
// Check ticket number AND registered mobile against VERIFIED members
app.get("/api/ticket-check", async (req, res) => {
  const ticket = normalizeTicket(req.query.number);
  const mobile = cleanText(req.query.mobile, 30).replace(/\D/g, "");

  if (!ticket || !mobile) {
    return res.status(400).json({
      found: false,
      message: "Please enter ticket number and registered mobile number."
    });
  }

  try {
    const members = await getData("members") || [];

    const member = members.find(m => {
      const savedMobile = cleanText(m.mobile, 30).replace(/\D/g, "");

      return (
        normalizeTicket(m.ticketNumber) === ticket &&
        savedMobile === mobile &&
        m.verified === true
      );
    });

    if (!member) {
      return res.json({
        found: false,
        success: false,
        message: "Details not matched or member is not verified."
      });
    }

    return res.json({
      found: true,
      success: true,
      message: "Verified member found.",
      member: publicMember(member)
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      found: false,
      success: false,
      message: "Ticket verification is unavailable."
    });
  }
});
