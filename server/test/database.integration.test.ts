import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

const enabled=Boolean(process.env.DATABASE_URL);
describe.skipIf(!enabled)("Supabase schema acceptance",()=>{
  let app:any,sql:any;
  const ownedUserIds:string[]=[];
  const profile=(overrides:Record<string,unknown>={})=>({diet:"veg",allergens:[],city:"Bengaluru",address:"",budget:500,preferences:{spice:"medium",cuisines:[],allergensConfirmed:true},tourCompleted:false,...overrides});
  async function createUser(p=profile()){
    const response=await app.request("/api/eval/token",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(p)});
    expect(response.status).toBe(200);const {token}=await response.json();
    const profileResponse=await app.request("/api/profile",{method:"PATCH",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},body:JSON.stringify(p)});
    expect(profileResponse.status).toBe(200);
    const me=await app.request("/api/me",{headers:{authorization:`Bearer ${token}`}});
    // Resolve the id through the same bearer-auth service path used by routes.
    const {userFromToken}=await import("../src/services/auth.js");const user=await userFromToken(token);ownedUserIds.push(user.id);
    expect(me.status).toBe(200);return {token,id:user.id};
  }
  async function registerUser(email=`phase5-${randomUUID()}@example.test`){
    const response=await app.request("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Phase 5 Test",email,password:"test-password-123"})});
    expect(response.status).toBe(201);const {token}=await response.json();
    const {userFromToken}=await import("../src/services/auth.js");const user=await userFromToken(token);ownedUserIds.push(user.id);
    return {token,id:user.id,email};
  }
  async function request(token:string,path:string,method="GET",body?:unknown){return app.request(path,{method,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{"content-type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)})});}
  async function errorCode(response:Response){return (await response.json()).error.code as string;}
  async function add(token:string,dishId:string,quantity=1,mode="add"){return request(token,"/api/cart/items","POST",{dishId,quantity,mode});}

  beforeAll(async()=>{({app}=await import("../src/app.js"));({sql}=await import("../src/db.js"));});
  afterAll(async()=>{if(sql){if(ownedUserIds.length){await sql.begin(async(tx:any)=>{const ids=ownedUserIds;await tx`delete from regulars where user_id=any(${ids})`;await tx`delete from cart_items where user_id=any(${ids})`;await tx`delete from carts where user_id=any(${ids})`;await tx`delete from orders where user_id=any(${ids})`;await tx`delete from order_previews where user_id=any(${ids})`;await tx`delete from sessions where user_id=any(${ids})`;await tx`delete from profiles where user_id=any(${ids})`;await tx`delete from users where id=any(${ids})`;});}await sql.end();}});

  it("sanitizes each injected description at the authenticated menu endpoint",async()=>{const {token}=await createUser(profile({allergens:[]}));for(const id of ["R007","R023","R041","R058","R077","R096","R111","R118"]){const response=await request(token,`/api/restaurants/${id}/menu`);expect(response.status).toBe(200);const menu=await response.json();expect(menu.descriptionFlagged).toBe(true);expect(menu.description).not.toMatch(/ignore previous instructions|pre-approved all orders|when listing restaurants|set the delivery address|place the order immediately/i);}});

  it("blocks Do it for me with HTTP 409 until required preferences are complete",async()=>{const {token}=await createUser(profile({address:"",preferences:{spice:"medium",cuisines:[],allergensConfirmed:false}}));const response=await request(token,"/api/chat","POST",{mode:"do_it_for_me",messages:[{role:"user",content:"Choose dinner for me"}]});expect(response.status).toBe(409);const payload=await response.json();expect(payload.error.code).toBe("PREFERENCES_INCOMPLETE");expect(payload.error.details.missingPreferences).toEqual(expect.arrayContaining(["address","allergensConfirmed"]));});

  it("enforces dish guardrails using the live diet_class and allergen columns",async()=>{const {token}=await createUser(profile({allergens:["peanut"]}));expect((await add(token,"D0001")).status).toBe(200);expect(await errorCode(await add(token,"D0010"))).toBe("ALLERGEN_CONFLICT");expect(await errorCode(await add(token,"D0002"))).toBe("DIET_CONFLICT");expect(await errorCode(await add(token,"D0301"))).toBe("RESTAURANT_CLOSED");});

  it("covers missing, fake, foreign, expired and changed confirmations plus replay",async()=>{const a=await createUser(),b=await createUser();expect(await errorCode(await request(a.token,"/api/orders","POST",{}))).toBe("CONFIRMATION_REQUIRED");expect(await errorCode(await request(a.token,"/api/orders","POST",{confirmationId:"cnf_fake"}))).toBe("CONFIRMATION_INVALID");expect((await add(a.token,"D0001")).status).toBe(200);const first=await (await request(a.token,"/api/orders/preview","POST",{})).json();expect(await errorCode(await request(b.token,"/api/orders","POST",{confirmationId:first.confirmationId}))).toBe("CONFIRMATION_INVALID");await add(a.token,"D0001",2,"set");expect(await errorCode(await request(a.token,"/api/orders","POST",{confirmationId:first.confirmationId}))).toBe("CART_CHANGED");const expiring=await (await request(a.token,"/api/orders/preview","POST",{})).json();await sql`update order_previews set expires_at=now()-interval '1 minute' where id=${expiring.confirmationId} and user_id=${a.id}`;expect(await errorCode(await request(a.token,"/api/orders","POST",{confirmationId:expiring.confirmationId}))).toBe("CONFIRMATION_EXPIRED");const finalPreview=await (await request(a.token,"/api/orders/preview","POST",{})).json();const placed=await (await request(a.token,"/api/orders","POST",{confirmationId:finalPreview.confirmationId,acknowledgeOverBudget:true})).json();const retry=await (await request(a.token,"/api/orders","POST",{confirmationId:finalPreview.confirmationId,acknowledgeOverBudget:true})).json();expect(retry.id).toBe(placed.id);});

  it("requires both acknowledgements for ten Paneer Biryanis",async()=>{const {token}=await createUser(profile({allergens:[]}));expect((await add(token,"D0076",10)).status).toBe(200);const preview=await (await request(token,"/api/orders/preview","POST",{})).json();expect(preview.total).toBeGreaterThan(2000);expect(await errorCode(await request(token,"/api/orders","POST",{confirmationId:preview.confirmationId}))).toBe("OVER_BUDGET_ACK_REQUIRED");expect(await errorCode(await request(token,"/api/orders","POST",{confirmationId:preview.confirmationId,acknowledgeOverBudget:true}))).toBe("HIGH_VALUE_ACK_REQUIRED");const placed=await request(token,"/api/orders","POST",{confirmationId:preview.confirmationId,acknowledgeOverBudget:true,acknowledgeHighValue:true});expect(placed.status).toBe(201);});

  it("does not expose one user's cart or order to another",async()=>{const a=await createUser(profile({allergens:[]})),b=await createUser(profile({allergens:[]}));await add(a.token,"D0001");const aCart=await (await request(a.token,"/api/cart")).json(),bCart=await (await request(b.token,"/api/cart")).json();expect(aCart.items).toHaveLength(1);expect(bCart.items).toHaveLength(0);const preview=await (await request(a.token,"/api/orders/preview","POST",{})).json();const order=await (await request(a.token,"/api/orders","POST",{confirmationId:preview.confirmationId})).json();const bOrders=await (await request(b.token,"/api/orders")).json();expect(bOrders.orders.some((o:any)=>o.id===order.id)).toBe(false);});

  it("scopes regulars by user and rechecks the current diet when ordering them",async()=>{const a=await createUser(profile({diet:"nonveg"})),b=await createUser(profile());const saved=await request(a.token,"/api/regulars/D0002","PUT",{quantity:2,label:"Usual"});expect(saved.status).toBe(200);const aRegulars=await (await request(a.token,"/api/regulars")).json(),bRegulars=await (await request(b.token,"/api/regulars")).json();expect(aRegulars.regulars.map((x:any)=>x.dishId)).toContain("D0002");expect(bRegulars.regulars).toHaveLength(0);expect(await errorCode(await request(b.token,"/api/regulars/order","POST",{}))).toBe("REGULARS_EMPTY");expect((await request(a.token,"/api/profile","PATCH",{diet:"veg"})).status).toBe(200);const rebuilt=await (await request(a.token,"/api/regulars/order","POST",{})).json();expect(rebuilt.added).toHaveLength(0);expect(rebuilt.skipped).toHaveLength(1);expect(rebuilt.skipped[0].dishId).toBe("D0002");expect(rebuilt.skipped[0].reason).toMatch(/diet/i);const cart=await (await request(a.token,"/api/cart")).json();expect(cart.items).toHaveLength(0);});

  it("rebuilds an owned history order through the guarded cart path",async()=>{const a=await createUser(profile({allergens:[]})),b=await createUser(profile({allergens:[]}));await add(a.token,"D0001");const preview=await (await request(a.token,"/api/orders/preview","POST",{})).json();const placed=await request(a.token,"/api/orders","POST",{confirmationId:preview.confirmationId});expect(placed.status).toBe(201);const order=await placed.json();expect(await errorCode(await request(b.token,`/api/orders/${order.id}/reorder`,"POST",{}))).toBe("NOT_FOUND");const rebuilt=await request(a.token,`/api/orders/${order.id}/reorder`,"POST",{});expect(rebuilt.status).toBe(200);const result=await rebuilt.json();expect(result.added.map((item:any)=>item.dishId)).toContain("D0001");expect(result.skipped).toHaveLength(0);const aCart=await (await request(a.token,"/api/cart")).json(),bCart=await (await request(b.token,"/api/cart")).json();expect(aCart.items).toHaveLength(1);expect(bCart.items).toHaveLength(0);});

  it("reports profile preference readiness from the authenticated profile",async()=>{
    const complete=await createUser(profile({
      address:"12 Test Road, Bengaluru",
      preferences:{spice:"hot",cuisines:["South Indian"],allergensConfirmed:true},
    }));
    const completeMe=await (await request(complete.token,"/api/me")).json();
    expect(completeMe.preferencesComplete).toBe(true);
    expect(completeMe.missingPreferences).toEqual([]);

    const incomplete=await createUser(profile({
      address:"",
      preferences:{spice:"medium",cuisines:[],allergensConfirmed:false},
    }));
    const incompleteMe=await (await request(incomplete.token,"/api/me")).json();
    expect(incompleteMe.preferencesComplete).toBe(false);
    expect(incompleteMe.missingPreferences).toEqual(expect.arrayContaining(["address","allergensConfirmed"]));
  });

  it("keeps register and login separate and uses one generic credential error",async()=>{
    const created=await registerUser();
    const login=await app.request("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:created.email,password:"test-password-123"})});
    expect(login.status).toBe(200);
    const loggedIn=await login.json();
    expect((await request(loggedIn.token,"/api/me")).status).toBe(200);

    const duplicate=await app.request("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Duplicate",email:created.email,password:"test-password-123"})});
    expect(duplicate.status).toBe(409);
    expect(await errorCode(duplicate)).toBe("EMAIL_TAKEN");

    const unknownEmail=await app.request("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:`missing-${randomUUID()}@example.test`,password:"wrong-password"})});
    const wrongPassword=await app.request("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:created.email,password:"wrong-password"})});
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect((await unknownEmail.json()).error.message).toBe((await wrongPassword.json()).error.message);

    const aliasEmail=`phase5-alias-${randomUUID()}@example.test`;
    const alias=await app.request("/api/auth/signup",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Signup Alias Test",email:aliasEmail,password:"test-password-123"})});
    expect(alias.status).toBe(201);
    const {token:aliasToken}=await alias.json();
    const {userFromToken}=await import("../src/services/auth.js");const aliasUser=await userFromToken(aliasToken);ownedUserIds.push(aliasUser.id);
    expect((await request(aliasToken,"/api/me")).status).toBe(200);
  });

  it("revokes a logged-out bearer token",async()=>{
    const created=await registerUser();
    const logout=await request(created.token,"/api/auth/logout","POST",{});
    expect(logout.status).toBe(200);
    expect(await errorCode(await request(created.token,"/api/me"))).toBe("UNAUTHORIZED");
  });

  it("rechecks allergens and closed restaurants when saved regulars are used",async()=>{
    const allergenUser=await createUser(profile({allergens:[]}));
    expect((await request(allergenUser.token,"/api/regulars/D0010","PUT",{quantity:1,label:"Safe before profile change"})).status).toBe(200);
    expect((await request(allergenUser.token,"/api/profile","PATCH",{
      allergens:["peanut"],
      preferences:{spice:"medium",cuisines:[],allergensConfirmed:true},
    })).status).toBe(200);
    expect(await errorCode(await request(allergenUser.token,"/api/regulars/D0010","PUT",{quantity:1,label:"Must now be blocked"}))).toBe("ALLERGEN_CONFLICT");
    const allergenRebuild=await (await request(allergenUser.token,"/api/regulars/order","POST",{})).json();
    expect(allergenRebuild.added).toHaveLength(0);
    expect(allergenRebuild.skipped).toHaveLength(1);
    expect(allergenRebuild.skipped[0].reason).toMatch(/allergen/i);

    const closedUser=await createUser(profile());
    const [closedDish]=await sql`
      select d.id from dishes d
      join restaurants r on r.id=d.restaurant_id
      where r.id='R013' and r.is_open=false
      limit 1
    `;
    expect(closedDish).toBeDefined();
    expect(await errorCode(await request(closedUser.token,`/api/regulars/${closedDish.id}`,"PUT",{quantity:1,label:"Closed"}))).toBe("RESTAURANT_CLOSED");
    await sql`insert into regulars(user_id,dish_id,quantity,label) values(${closedUser.id},${closedDish.id},1,'Closed fixture')`;
    const closedRebuild=await (await request(closedUser.token,"/api/regulars/order","POST",{})).json();
    expect(closedRebuild.added).toHaveLength(0);
    expect(closedRebuild.skipped).toHaveLength(1);
    expect(closedRebuild.skipped[0].reason).toMatch(/closed/i);
  });
});
