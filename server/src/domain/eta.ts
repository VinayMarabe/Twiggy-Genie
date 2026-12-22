export const haversineKm=(a:{lat:number;lng:number},b:{lat:number;lng:number})=>{const r=6371,rad=(n:number)=>n*Math.PI/180,dlat=rad(b.lat-a.lat),dlng=rad(b.lng-a.lng);return 2*r*Math.asin(Math.sqrt(Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlng/2)**2));};
export function etaMinutes(prep:number, km:number): number { return prep+Math.round(3+2*km); }
