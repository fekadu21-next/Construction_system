import { equipmentInventoryRepository } from "./equipmentInventoryRepository.js";
import { equipmentDetailRepository } from "./equipmentDetailRepository.js";
import { equipmentRequestRepository } from "./equipmentRequestRepository.js";
import { equipmentLifecycleRepository } from "./equipmentLifecycleRepository.js";
import { equipmentUsageRepository } from "./equipmentUsageRepository.js";

export const seEquipmentRepository = {
  ...equipmentInventoryRepository,
  ...equipmentDetailRepository,
  ...equipmentRequestRepository,
  ...equipmentLifecycleRepository,
  ...equipmentUsageRepository,
};
