import {useQuery} from "@tanstack/react-query";
import {Link} from "react-router-dom";
import {api} from "../../lib/api";
import {useAuth} from "../auth/store";
import {Empty,Failure,Loading} from "../../components/ui";
import { money } from "../../lib/money.js";

export default function Orders(){
 const id=useAuth(s=>s.user?.id),q=useQuery({queryKey:["orders",id],queryFn:()=>api.get("/orders").then(r=>r.data.orders)});
 return <><h1>Your orders</h1>{q.isPending?<Loading/>:q.isError?<Failure error={q.error} retry={q.refetch}/>:q.data.length?<div className="panel"><table><thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th></tr></thead><tbody>{q.data.map(o=><tr key={o._id}><td><Link to={`/orders/${o._id}`}>#{o._id.slice(-8)}</Link></td><td>{new Date(o.createdAt).toLocaleDateString()}</td><td>{money(o.total)}</td><td><span className="badge">{o.status}</span></td></tr>)}</tbody></table></div>:<Empty text="You have no orders yet."/>}</>;
}
