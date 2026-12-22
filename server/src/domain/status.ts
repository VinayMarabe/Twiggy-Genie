export type OrderStatus="PLACED"|"ACCEPTED"|"PREPARING"|"OUT_FOR_DELIVERY"|"DELIVERED"|"CANCELLED";
export function statusAt(placedAt:Date, now=new Date(), speed=12):OrderStatus { const m=Math.max(0,(now.getTime()-placedAt.getTime())/60000*speed); return m<2?"PLACED":m<7?"ACCEPTED":m<18?"PREPARING":m<30?"OUT_FOR_DELIVERY":"DELIVERED"; }
