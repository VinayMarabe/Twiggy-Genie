import { Hono } from "hono";import { bodyLimit } from "hono/body-limit";import { cors } from "hono/cors";import { streamSSE } from "hono/streaming";import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";import { z } from "zod";import { ApiError,statusFor } from "./domain/errors.js";import { cleanProfile,tokenFor,userFromToken,signup,register,login,logout,updateProfile,type SessionUser } from "./services/auth.js";import { createMcpServer } from "./services/mcp.js";import { enforceChatRateLimit,readChatInput,streamChat } from "./services/chat-agent.js";import { enforceIpRateLimit } from "./services/rate-limit.js";import * as catalogue from "./services/catalogue.js";import * as cart from "./services/cart.js";import * as orders from "./services/orders.js";
import { indiaServiceTime, validServiceTime } from "./domain/restaurant-hours.js";
import { getCatalogueDataset } from "./services/dataset.js";
import * as regulars from "./services/regulars.js";
import * as groups from "./services/groups.js";
type User=SessionUser;type Env={Variables:{user:User}};
export const app=new Hono<Env>();
function boundedEnv(name:string,fallback:number,min:number,max:number){const n=Number(process.env[name]);return Number.isInteger(n)?Math.max(min,Math.min(max,n)):fallback;}
function clientIp(request:Request){const forwarded=request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();return forwarded||request.headers.get("cf-connecting-ip")?.trim()||request.headers.get("x-real-ip")?.trim()||"unknown";}
app.use("*",bodyLimit({maxSize:boundedEnv("MAX_REQUEST_BODY_BYTES",65536,1024,1048576),onError:c=>c.json({error:{code:"PAYLOAD_TOO_LARGE",message:"Request body is too large",details:{}}},413)}));
app.onError((e,c)=>{if(e instanceof ApiError)return c.json({error:{code:e.code,message:e.message,details:e.details}},statusFor[e.code] as any);if(e instanceof z.ZodError)return c.json({error:{code:"VALIDATION",message:"Invalid request",details:e.issues}},400);console.error(e);return c.json({error:{code:"NOT_FOUND",message:"Internal server error",details:{}}},500);});
app.get("/health",async c=>{const {sql}=await import("./db.js");await sql`select 1`;return c.json({ok:true});});
app.on(["POST","GET","DELETE"],"/mcp",async c=>{const token=c.req.header("authorization")?.replace(/^Bearer\s+/i,"");if(!token)throw new ApiError("UNAUTHORIZED","Bearer token required");const user=await userFromToken(token);const currentTime=validServiceTime(c.req.header("x-twiggy-current-time"))??indiaServiceTime();const server=createMcpServer({...user,profile:{...user.profile,currentTime}});const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined});await server.connect(transport);return transport.handleRequest(c.req.raw);});
const chatOrigins=new Set((process.env.CORS_ORIGINS??"").split(",").map(x=>x.trim()).filter(Boolean));
const evalTokensEnabled=process.env.NODE_ENV!=="production"||process.env.ALLOW_EVAL_TOKENS==="true";
const evalIpLimit=boundedEnv("EVAL_TOKEN_RATE_LIMIT_PER_MIN",30,1,300);
const authIpLimit=boundedEnv("AUTH_RATE_LIMIT_PER_MIN",10,1,120);
app.use("/api/*",async(c,next)=>{const path=c.req.path;const ip=clientIp(c.req.raw);if(path==="/api/eval/token")enforceIpRateLimit(`eval:${ip}`,evalIpLimit);else if(path==="/api/login"||path==="/api/signup"||path.startsWith("/api/auth/"))enforceIpRateLimit(`auth:${ip}`,authIpLimit);await next();});
app.use("/api/*",cors({origin:origin=>chatOrigins.has(origin)?origin:undefined,allowHeaders:["Authorization","Content-Type","X-Twiggy-Current-Time"],allowMethods:["GET","POST","PUT","PATCH","DELETE","OPTIONS"],maxAge:600}));
app.post("/api/eval/token",async c=>{if(!evalTokensEnabled)return c.json({error:{code:"NOT_FOUND",message:"Not found",details:{}}},404);const body=await c.req.json();const p=cleanProfile(body.profile??body);return c.json({token:await tokenFor(p),expiresIn:86400});});
const registerHandler=async(c:any)=>{const b=z.object({name:z.string().trim().min(1).max(120),email:z.string().trim().email().max(254),password:z.string().min(8).max(256)}).strict().parse(await c.req.json());return c.json({token:await register(b.name,b.email,b.password),expiresIn:86400},201);};
const loginHandler=async(c:any)=>{const b=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(256)}).strict().parse(await c.req.json());return c.json({token:await login(b.email,b.password),expiresIn:86400});};
app.post("/api/auth/register",registerHandler);
app.post("/api/auth/signup",registerHandler);
app.post("/api/auth/login",loginHandler);
app.post("/api/signup",async c=>{const b=z.object({email:z.string().email(),password:z.string().min(8),name:z.string().min(1),profile:z.unknown()}).parse(await c.req.json());return c.json({token:await signup(b.email,b.password,b.name,cleanProfile(b.profile)),expiresIn:86400},201);});
app.post("/api/login",loginHandler);
app.get("/api/groups/:id",async c=>{const g=await groups.getGroupOrder(c.req.param("id"));if(!g)throw new ApiError("NOT_FOUND","Group order not found");return c.json(g);});
app.post("/api/groups/:id/items",async c=>{const b=z.object({participantName:z.string().trim().min(1).max(60),dishId:z.string().min(1),quantity:z.number().int().min(1).max(20).default(1)}).parse(await c.req.json());return c.json(await groups.addGroupOrderItem({groupId:c.req.param("id"),participantName:b.participantName,dishId:b.dishId,quantity:b.quantity}));});
app.delete("/api/groups/:id/items/:itemId",async c=>c.json(await groups.removeGroupOrderItem(c.req.param("id"),c.req.param("itemId"))));
app.use("/api/*",async(c,next)=>{if(c.req.path==="/api/eval/token")return next();const token=c.req.header("authorization")?.replace(/^Bearer\s+/i,"");if(!token)throw new ApiError("UNAUTHORIZED","Bearer token required");const user=await userFromToken(token);const currentTime=validServiceTime(c.req.header("x-twiggy-current-time"))??indiaServiceTime();c.set("user",{...user,profile:{...user.profile,currentTime}});await next();});
app.post("/api/auth/logout",async c=>{const token=c.req.header("authorization")?.replace(/^Bearer\s+/i,"");if(token)await logout(token);return c.json({ok:true});});
app.post("/api/chat",async c=>{
  const user=c.get("user");
  enforceChatRateLimit(user.id);
  const input=await readChatInput(c.req.raw);
  const doItForMe=input.mode==="do_it_for_me"||(input.mode===undefined&&input.doItForMe);
  if(doItForMe&&!user.preferencesComplete)throw new ApiError("PREFERENCES_INCOMPLETE","Complete your food preferences before using Do it for me.",{missingPreferences:user.missingPreferences});
  const token=c.req.header("authorization")?.replace(/^Bearer\s+/i,"")??"";
  return streamSSE(c,async stream=>{
    try{
      await streamChat(user,input,token,async event=>{await stream.writeSSE({event:event.type,data:JSON.stringify(event)});});
    }catch(error){
      const reason=error instanceof ApiError?error.message:"The assistant service is unavailable. Please try again.";
      await stream.writeSSE({event:"blocked",data:JSON.stringify({type:"blocked",reason})});
      await stream.writeSSE({event:"done",data:JSON.stringify({type:"done",usage:{inputTokens:0,outputTokens:0,totalTokens:0,cost:null}})});
    }
  });
});
app.get("/api/catalogue/dataset",async c=>c.json(await getCatalogueDataset()));
app.get("/api/me",c=>c.json(c.get("user")));
app.patch("/api/profile",async c=>{const result=await updateProfile(c.get("user").id,await c.req.json());return c.json({profile:result.profile,preferencesComplete:result.preferencesComplete,missingPreferences:result.missingPreferences});});
app.get("/api/restaurants",async c=>c.json({restaurants:await catalogue.searchRestaurants(c.get("user").profile,c.req.query())}));
app.get("/api/restaurants/:id/menu",async c=>{const menu=await catalogue.getMenu(c.get("user").profile,c.req.param("id"));if(!menu)throw new ApiError("NOT_FOUND","Restaurant not found");return c.json(menu);});
app.get("/api/cart",async c=>c.json(await cart.getCart(c.get("user").id)));
app.post("/api/cart/items",async c=>{const b=await c.req.json();const schema=z.object({dishId:z.string(),quantity:z.number().int().min(0).max(20),mode:z.enum(["add","set"]).default("add"),replaceCart:z.boolean().default(false)});const v=schema.parse(b);return c.json(await cart.addToCart(c.get("user").id,c.get("user").profile,v.dishId,v.quantity,v.mode,v.replaceCart));});
app.post("/api/orders/preview",async c=>c.json(await orders.previewOrder(c.get("user").id,c.get("user").profile)));
app.post("/api/orders",async c=>{const b=await c.req.json();return c.json(await orders.placeOrder(c.get("user").id,c.get("user").profile,b.confirmationId,b.acknowledgeOverBudget,b.acknowledgeHighValue),201);});
app.get("/api/orders",async c=>c.json({orders:await orders.listOrders(c.get("user").id)}));
app.post("/api/orders/:id/reorder",async c=>c.json(await orders.rebuildOrderCart(c.get("user").id,c.get("user").profile,c.req.param("id"))));
app.post("/api/orders/:id/cancel",async c=>c.json(await orders.cancelOrder(c.get("user").id,c.req.param("id"))));
app.get("/api/regulars",async c=>c.json({regulars:await regulars.listRegulars(c.get("user").id)}));
app.put("/api/regulars/:dishId",async c=>{const b=z.object({quantity:z.number().int().min(1).max(20),label:z.string().trim().max(80).default("")}).strict().parse(await c.req.json());return c.json(await regulars.saveRegular(c.get("user").id,c.get("user").profile,c.req.param("dishId"),b.quantity,b.label));});
app.delete("/api/regulars/:dishId",async c=>c.json(await regulars.deleteRegular(c.get("user").id,c.req.param("dishId"))));
app.post("/api/regulars/order",async c=>{const b=z.object({restaurantId:z.string().min(1).optional()}).strict().parse(await c.req.json());return c.json(await regulars.orderRegulars(c.get("user").id,c.get("user").profile,b.restaurantId));});
app.post("/api/groups",async c=>{const u=c.get("user");const b=z.object({hostName:z.string().trim().min(1).max(80).optional(),city:z.string().trim().min(1).max(80).optional(),restaurantId:z.string().min(1).nullable().optional(),initialItems:z.array(z.object({dishId:z.string().min(1),quantity:z.number().int().min(1).max(20)})).max(30).optional()}).parse(await c.req.json());return c.json(await groups.createGroupOrder({hostUserId:u.id,hostName:b.hostName||u.name,city:b.city||u.profile.city,restaurantId:b.restaurantId??null,initialItems:b.initialItems}),201);});
app.post("/api/groups/:id/merge",async c=>c.json(await groups.markGroupOrderMerged(c.req.param("id"),c.get("user").id)));
app.get("/api/orders/:id/events",async c=>{const id=c.req.param("id"),u=c.get("user");const found=(await orders.listOrders(u.id)).find((x:any)=>String(x.id)===id);if(!found)throw new ApiError("NOT_FOUND","Order not found");return streamSSE(c,async stream=>{let last="";while(true){const current=(await orders.listOrders(u.id)).find((x:any)=>String(x.id)===id);if(!current)break;if(current.status!==last){await stream.writeSSE({event:"status",data:JSON.stringify({id,status:current.status})});last=current.status;}if(current.status==="DELIVERED"||current.status==="CANCELLED")break;await stream.sleep(2000);}});});
