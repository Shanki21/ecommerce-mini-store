import {useParams,useSearchParams,Link} from "react-router-dom";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {api,errorMessage} from "../../lib/api";
import {useAuth} from "../auth/store";
import {Failure,Loading} from "../../components/ui";
import { money } from "../../lib/money.js";
import toast from "react-hot-toast";

export default function Order(){
 const {id}=useParams(),[search]=useSearchParams(),user=useAuth(s=>s.user?.id),qc=useQueryClient();
 const key=["order",user,id],q=useQuery({queryKey:key,queryFn:()=>api.get(`/orders/${id}`).then(r=>r.data.order),refetchInterval:query=>query.state.data?.status==="pending"&&search.get("payment")==="success"?2000:false});
 const pay=useMutation({mutationFn:()=>api.post(`/orders/${id}/pay`),onSuccess:r=>window.location.assign(r.data.url),onError:e=>toast.error(errorMessage(e))});
 const cancel=useMutation({mutationFn:()=>api.post(`/orders/${id}/cancel`),onSuccess:()=>{toast.success("Order cancelled");qc.invalidateQueries({queryKey:key});qc.invalidateQueries({queryKey:["orders"]});qc.invalidateQueries({queryKey:["products"]});},onError:e=>toast.error(errorMessage(e))});
 if(q.isPending)return <Loading/>;if(q.isError)return <Failure error={q.error} retry={q.refetch}/>;
 const o=q.data;
 return <><Link to="/orders">← Orders</Link><h1>Order #{o._id.slice(-8)}</h1><p><span className="badge">{o.status}</span></p>{search.get("payment")==="success"&&o.status==="pending"&&<p>Waiting for payment confirmation from Stripe…</p>}{search.get("payment")==="cancelled"&&o.status==="pending"&&<p>Payment not completed. You can retry below.</p>}{o.status==="paid"&&<p>Payment confirmed.</p>}<section className="panel"><h2>Items</h2>{o.items.map(i=><div className="row" key={i.product}><span>{i.name} × {i.quantity}</span><strong>{money(i.price*i.quantity)}</strong></div>)}<h3>Total {money(o.total)}</h3><p>Shipping address: {Object.values(o.shippingAddress).join(", ")}</p><div className="row">{o.status==="pending"&&<button disabled={pay.isPending} onClick={()=>pay.mutate()}>Retry payment</button>}{["pending","paid"].includes(o.status)&&<button className="secondary" disabled={cancel.isPending} onClick={()=>{if(confirm("Cancel this order?"))cancel.mutate();}}>Cancel order</button>}</div></section></>;
}
