import { logAudit } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

export async function recordReportExport(req, res, next) {
  try {
    const { reportTitle, format } = req.body;
    if (!reportTitle || !format) {
      return res.status(400).json({ success: false, message: 'reportTitle and format are required.' });
    }

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'REPORT_GENERATED',
      entityType: 'Report',
      entityId: String(format).toUpperCase(),
      description: `Generated ${reportTitle} (${String(format).toUpperCase()}).`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'report',
      title: `Report Generated (${String(format).toUpperCase()})`,
      message: `${reportTitle} was exported by ${req.user.fullName}.`,
      actorName: req.user.fullName,
    });

    res.status(201).json({ success: true });
  } catch (err) {
    next(err);
  }
}
