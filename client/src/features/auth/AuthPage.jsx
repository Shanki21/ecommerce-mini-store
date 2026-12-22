import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link,useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api,errorMessage } from "../../lib/api";
import { useAuth } from "./store";
import { useGuestCart } from "../cart/store";
import { Field } from "../../components/ui";
import toast from "react-hot-toast";
const login=z.object({email:z.string().email(),password:z.string().min(8)});
const register=login.extend({name:z.string().min(2)});
export default function AuthPage({registerMode=false}){
 const navigate=useNavigate(), qc=useQueryClient();
 const {register:field,handleSubmit,formState:{errors,isSubmitting}}=useForm({resolver:zodResolver(registerMode?register:login)});
 async function submit(values){
  try{
   const {data}=await api.post(registerMode?"/auth/register":"/auth/login",values);
   useAuth.getState().setSession(data);
   const guest=useGuestCart.getState();
   if(guest.items.length){
    try{
      const merged=await api.post("/cart/merge",{mergeId:guest.mergeId||crypto.randomUUID(),items:guest.items.map(({productId,quantity})=>({productId,quantity}))});
      guest.clear(); if(merged.data.adjustments?.length) toast("Some quantities adjusted to stock");
    }catch(e){toast.error("Guest cart could not merge; saved locally");}
   }
   qc.invalidateQueries({queryKey:["cart"]}); toast.success(registerMode?"Account created":"Welcome back");navigate("/");
  }catch(e){toast.error(errorMessage(e));}
 }
 return <section className="form-box"><h1>{registerMode?"Create account":"Welcome back"}</h1><form onSubmit={handleSubmit(submit)}>
 {registerMode&&<Field label="Name" error={errors.name?.message}><input {...field("name")} autoComplete="name"/></Field>}
 <Field label="Email" error={errors.email?.message}><input type="email" {...field("email")} autoComplete="email"/></Field>
 <Field label="Password" error={errors.password?.message}><input type="password" {...field("password")} autoComplete={registerMode?"new-password":"current-password"}/></Field>
 <button disabled={isSubmitting}>{isSubmitting?"Please wait…":registerMode?"Register":"Login"}</button>
 </form><p>{registerMode?<Link to="/login">Already registered? Login</Link>:<Link to="/register">New here? Create an account</Link>}</p></section>;
}