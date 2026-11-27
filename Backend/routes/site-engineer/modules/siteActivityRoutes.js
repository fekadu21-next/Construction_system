import express from "express";
import {
  seActivityController,
  seAttendanceController,
} from "../../../controllers/site-engineer/index.js";
import {
  validateCreateActivity,
  validateUpdateActivity,
  validateRecordAttendance,
  validateUpdateAttendance,
} from "../../../validations/site-engineer/index.js";

const router = express.Router();

router.get("/activities", seActivityController.getActivities);
router.post("/activities", validateCreateActivity, seActivityController.createActivity);
router.get("/activities/:activityId", seActivityController.getActivityById);
router.patch("/activities/:activityId", validateUpdateActivity, seActivityController.updateActivity);

router.get("/attendance", seAttendanceController.getAttendance);
router.post("/attendance", validateRecordAttendance, seAttendanceController.recordAttendance);
router.patch("/attendance/:attendanceId", validateUpdateAttendance, seAttendanceController.updateAttendance);

export default router;