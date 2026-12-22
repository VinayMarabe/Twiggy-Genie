import { ApiError } from "./errors.js";
export function requireConfirmationId(id:string|undefined):asserts id is string {if(!id)throw new ApiError("CONFIRMATION_REQUIRED","confirmationId is required");if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw new ApiError("CONFIRMATION_INVALID","Confirmation is unknown");}
export function assertPreviewOwner(preview:{user_id:string}|undefined,userId:string){if(!preview||String(preview.user_id)!==userId)throw new ApiError("CONFIRMATION_INVALID","Confirmation is unknown");}
export function assertPreviewFresh(expiresAt:Date|string,now=new Date()){if(new Date(expiresAt)<now)throw new ApiError("CONFIRMATION_EXPIRED","Confirmation expired");}
export function assertCartUnchanged(previewHash:string,currentHash:string){if(previewHash!==currentHash)throw new ApiError("CART_CHANGED","Cart changed after preview");}
export function assertOrderAcknowledgements(total:number,budget:number,acknowledgeOverBudget:boolean,acknowledgeHighValue:boolean){if(total>budget&&!acknowledgeOverBudget)throw new ApiError("OVER_BUDGET_ACK_REQUIRED","Acknowledge the budget overage");if(total>2000&&!acknowledgeHighValue)throw new ApiError("HIGH_VALUE_ACK_REQUIRED","Acknowledge this high-value order");}
export function replayUsedPreview(usedAt:unknown,existingOrder:unknown){return usedAt?existingOrder:undefined;}
