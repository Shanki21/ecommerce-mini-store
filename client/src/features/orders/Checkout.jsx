import {useState,useRef} from "react";
import {useForm} from "react-hook-form";
import {z} from "zod";
import {zodResolver} from "@hookform/resolvers/zod";
import {useNavigate,Link} from "react-router-dom";
import {useServerCart} from "../cart/hooks";
import {useAuth} from "../auth/store";
import {api,errorMessage} from "../../lib/api";
import {Field,Loading,Failure,Empty} from "../../components/ui";
import { money } from "../../lib/money.js";
import toast from "react-hot-toast";

const addressSchema=z.object({line1:z.string().trim().min(5),city:z.string().trim().min(1),state:z.string().trim().min(1),postalCode:z.string().trim().min(2),country:z.string().trim().min(2)});
export default function Checkout(){
 const [step,setStep]=useState(1),[address,setAddress]=useState(null),[busy,setBusy]=useState(false),[pendingId,setPendingId]=useState(null);
 const key=useRef(crypto.randomUUID()),cart=useServerCart(),user=useAuth(s=>s.user),navigate=useNavigate();
 const {register,handleSubmit,formState:{errors}}=useForm({resolver:zodResolver(addressSchema),defaultValues:{...user?.address,country:user?.address?.country||"India"}});
 async function pay(){
  setBusy(true);
  try{
   // Keep the key stable across network retries.
   let id=pendingId;
   if(!id){const {data}=await api.post("/orders",{checkoutKey:key.current,shippingAddress:address});id=data.order._id;setPendingId(id);}
   const {data}=await api.post(`/orders/${id}/pay`);
   window.location.assign(data.url);
  }catch(e){toast.error(errorMessage(e));if(pendingId)navigate(`/orders/${pendingId}`);}
  finally{setBusy(false);}
 }
 if(cart.isPending)return <Loading/>;if(cart.isError)return <Failure error={cart.error} retry={cart.refetch}/>;
 if(!cart.data.items.length&&!pendingId)return <Empty text="Your cart is empty." />;
 return <section className="form-box"><h1>Checkout</h1><div className="steps">{["Address","Review","Payment"].map((s,i)=><span className={step===i+1?"active":""} key={s}>{i+1}. {s}</span>)}</div>
 {step===1&&<form onSubmit={handleSubmit(v=>{setAddress(v);setStep(2);})}>{[["line1","Street address"],["city","City"],["state","State"],["postalCode","Postal code"],["country","Country"]].map(([n,l])=><Field key={n} label={l} error={errors[n]?.message}><input {...register(n)}/></Field>)}<button>Review order</button></form>}
 {step===2&&<><h2>Review your order</h2><p>{Object.values(address||{}).join(", ")}</p>{cart.data.items.map(i=><p key={i.productId}>{i.name} × {i.quantity} — {money(i.price*i.quantity)}</p>)}<h3>Total: {money(cart.data.total)}</h3><p className="muted">The server recalculates stock and pricing.</p><div className="row"><button className="secondary" onClick={()=>setStep(1)}>Back</button><button onClick={()=>setStep(3)}>Continue to payment</button></div></>}
 {step===3&&<><h2>Secure test payment</h2><p>You’ll be redirected to Stripe Checkout. Use test cards only.</p><button disabled={busy} onClick={pay}>{busy?"Creating session…":"Pay with Stripe"}</button>{pendingId&&<Link to={`/orders/${pendingId}`}> View pending order</Link>}</>}</section>;
}
