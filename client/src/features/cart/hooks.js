import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import { api,errorMessage } from "../../lib/api";
import { useAuth } from "../auth/store";
import toast from "react-hot-toast";
// Cart state lives in React Query for authenticated users.
export function useServerCart(){
 const id=useAuth(s=>s.user?.id);
 return useQuery({queryKey:["cart",id],queryFn:()=>api.get("/cart").then(r=>r.data),enabled:!!id});
}
export function useCartMutation(){
 const id=useAuth(s=>s.user?.id), qc=useQueryClient(), key=["cart",id];
 return useMutation({
  mutationFn:({productId,quantity})=>quantity===0?api.delete(`/cart/items/${productId}`):api.put("/cart/items",{productId,quantity}),
  onMutate:async ({productId,quantity})=>{
   await qc.cancelQueries({queryKey:key});
   const previous=qc.getQueryData(key);
   // Optimistically update existing lines; server response is authoritative.
   if(previous) qc.setQueryData(key,old=>{
    const items=old.items.map(i=>i.productId===productId?{...i,quantity}:i).filter(i=>i.quantity>0);
    const subtotal=items.reduce((s,i)=>s+i.price*i.quantity,0),shipping=subtotal===0||subtotal>=10000?0:499;
    return {...old,items,subtotal,shipping,total:subtotal+shipping};
   });
   return {previous};
  },
  onError:(error,vars,context)=>{if(context?.previous)qc.setQueryData(key,context.previous);toast.error(errorMessage(error));},
  onSuccess:({data})=>{qc.setQueryData(key,data);toast.success("Cart updated");},
  onSettled:()=>qc.invalidateQueries({queryKey:key})
 });
}