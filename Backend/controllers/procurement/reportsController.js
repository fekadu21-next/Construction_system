import { reportsService } from "../../services/procurement/reportsService.js";

const handle = (res, error, fallback) => {
  console.error("Procurement reports error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode && error.statusCode < 500 ? error.message : fallback,
  });
};

export const reportsController = {
  async getMeta(req, res) {
    try {
      const data = await reportsService.getMeta();
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load report filters");
    }
  },

  async getMaterials(req, res) {
    try {
      const data = await reportsService.getMaterialReport(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load materials report");
    }
  },

  async getEquipment(req, res) {
    try {
      const data = await reportsService.getEquipmentReport(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment report");
    }
  },

  async getSuppliers(req, res) {
    try {
      const data = await reportsService.getSupplierScorecard(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load supplier scorecard");
    }
  },

  async exportCsv(req, res) {
    try {
      const { filename, csv } = await reportsService.exportCsv(req.params.section, req.query || {});
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.status(200).send(csv);
    } catch (error) {
      handle(res, error, "Failed to export report");
    }
  },
};
