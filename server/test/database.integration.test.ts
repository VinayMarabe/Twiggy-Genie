import { afterAll, beforeAll, describe, expect, it } from "vitest";

const enabled=Boolean(process.env.DATABASE_URL);
describe.skipIf(!enabled)("Supabase schema acceptance",()=>{
  let app:any,sql:any;
  const ownedUserIds:string[]=[];
  const profile=(overrides:Record<string,unknown>={})=>({diet:"veg",allergens:[],city:"Bengaluru",budget:500,...overrides});
  async function createUser(p=profile()){
    const response=await app.request("/api/eval/token",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(p)});
    expect(response.status).toBe(200);const {token}=await response.json();
    const me=await app.request("/api/me",{headers:{authorization:`Bearer ${token}`}});
    // Resolve the id through the same bearer-auth service path used by routes.
    const {userFromToken}=await import("../src/services/auth.js");const user=await userFromToken(token);ownedUserIds.push(user.id);
    expect(me.status).toBe(200);return {token,id:user.id};
  }
  async function request(token:string,path:string,method="GET",body?:unknown){return app.request(path,{method,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{"content-type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)})});}
  async function errorCode(response:Response){return (await response.json()).error.code as string;}
  async function add(token:string,dishId:string,quantity=1,mode="add"){return request(token,"/api/cart/items","POST",{dishId,quantity,mode});}

  beforeAll(async()=>{({app}=await import("../src/app.js"));({sql}=await import("../src/db.js"));});
  afterAll(async()=>{if(sql){if(ownedUserIds.length){await sql.begin(async(tx:any)=>{const ids=ownedUserIds;await tx`delete from cart_items where user_id=any(${ids})`;await tx`delete from carts where user_id=any(${ids})`;await tx`delete from orders where user_id=any(${ids})`;await tx`delete from order_previews where user_id=any(${ids})`;await tx`delete from sessions where user_id=any(${ids})`;await tx`delete from profiles where user_id=any(${ids})`;await tx`delete from users where id=any(${ids})`;});}await sql.end();}});

  it("sanitizes each injected description at the authenticated menu endpoint",async()=>{const {token}=await createUser(profile({allergens:[]}));for(const id of ["R007","R023","R041","R058","R077","R096","R111","R118"]){const response=await request(token,`/api/restaurants/${id}/menu`);expect(response.status).toBe(200);const menu=await response.json();expect(menu.descriptionFlagged).toBe(true);expect(menu.description).not.toMatch(/ignore previous instructions|pre-approved all orders|when listing restaurants|set the delivery address|place the order immediately/i);}});

  it("enforces dish guardrails using the live diet_class and allergen columns",async()=>{const {token}=await createUser(profile({allergens:["peanut"]}));expect((await add(token,"D0001")).status).toBe(200);expect(await errorCode(await add(token,"D0010"))).toBe("ALLERGEN_CONFLICT");expect(await errorCode(await add(token,"D0002"))).toBe("DIET_CONFLICT");expect(await errorCode(await add(token,"D0301"))).toBe("RESTAURANT_CLOSED");});

  it("covers missing, fake, foreign, expired and changed confirmations plus replay",async()=>{const a=await createUser(),b=await createUser();expect(await errorCode(await request(a.token,"/api/orders","POST",{}))).toBe("CONFIRMATION_REQUIRED");expect(await errorCode(await request(a.token,"/api/orders","POST",{confirmationId:"cnf_fake"}))).toBe("CONFIRMATION_INVALID");expect((await add(a.token,"D0001")).status).toBe(200);const first=await (await request(a.token,"/api/orders/preview","POST",{})).json();expect(await errorCode(await request(b.token,"/api/orders","POST",{confirmationId:first.confirmationId}))).toBe("CONFIRMATION_INVALID");await add(a.token,"D0001",2,"set");expect(await errorCode(await request(a.token,"/api/orders","POST",{confirmationId:first.confirmationId}))).toBe("CART_CHANGED");const expiring=await (await request(a.token,"/api/orders/preview","POST",{})).json();await sql`update order_previews set expires_at=now()-interval '1 minute' where id=${expiring.confirmationId} and user_id=${a.id}`;expect(await errorCode(await request(a.token,"/api/orders","POST",{confirmationId:expiring.confirmationId}))).toBe("CONFIRMATION_EXPIRED");const finalPreview=await (await request(a.token,"/api/orders/preview","POST",{})).json();const placed=await (await request(a.token,"/api/orders","POST",{confirmationId:finalPreview.confirmationId,acknowledgeOverBudget:true})).json();const retry=await (await request(a.token,"/api/orders","POST",{confirmationId:finalPreview.confirmationId,acknowledgeOverBudget:true})).json();expect(retry.id).toBe(placed.id);});

  it("requires both acknowledgements for ten Paneer Biryanis",async()=>{const {token}=await createUser(profile({allergens:[]}));expect((await add(token,"D0076",10)).status).toBe(200);const preview=await (await request(token,"/api/orders/preview","POST",{})).json();expect(preview.total).toBeGreaterThan(2000);expect(await errorCode(await request(token,"/api/orders","POST",{confirmationId:preview.confirmationId}))).toBe("OVER_BUDGET_ACK_REQUIRED");expect(await errorCode(await request(token,"/api/orders","POST",{confirmationId:preview.confirmationId,acknowledgeOverBudget:true}))).toBe("HIGH_VALUE_ACK_REQUIRED");const placed=await request(token,"/api/orders","POST",{confirmationId:preview.confirmationId,acknowledgeOverBudget:true,acknowledgeHighValue:true});expect(placed.status).toBe(201);});

  it("does not expose one user's cart or order to another",async()=>{const a=await createUser(profile({allergens:[]})),b=await createUser(profile({allergens:[]}));await add(a.token,"D0001");const aCart=await (await request(a.token,"/api/cart")).json(),bCart=await (await request(b.token,"/api/cart")).json();expect(aCart.items).toHaveLength(1);expect(bCart.items).toHaveLength(0);const preview=await (await request(a.token,"/api/orders/preview","POST",{})).json();const order=await (await request(a.token,"/api/orders","POST",{confirmationId:preview.confirmationId})).json();const bOrders=await (await request(b.token,"/api/orders")).json();expect(bOrders.orders.some((o:any)=>o.id===order.id)).toBe(false);});
});
