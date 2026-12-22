import {useState} from "react";
import {useParams} from "react-router-dom";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {useForm} from "react-hook-form";
import {z} from "zod";
import {zodResolver} from "@hookform/resolvers/zod";
import {api,errorMessage} from "../../lib/api";
import {useAuth} from "../auth/store";
import {useGuestCart} from "../cart/store";
import {useServerCart,useCartMutation} from "../cart/hooks";
import {Photo,ProductCard,Loading,Failure,Empty,Field} from "../../components/ui";
import { money } from "../../lib/money.js";
import toast from "react-hot-toast";

const reviewSchema=z.object({rating:z.coerce.number().int().min(1).max(5),comment:z.string().min(3).max(1000)});
function Reviews({id}){
 const user=useAuth(s=>s.user),qc=useQueryClient();
 const query=useQuery({queryKey:["reviews",id],queryFn:()=>api.get(`/reviews/${id}`).then(r=>r.data.items)});
 const {register,handleSubmit,reset,formState:{errors}}=useForm({resolver:zodResolver(reviewSchema),defaultValues:{rating:5,comment:""}});
 const update=useMutation({mutationFn:v=>api.put(`/reviews/${id}`,v),onSuccess:()=>{qc.invalidateQueries({queryKey:["reviews",id]});qc.invalidateQueries({queryKey:["product"]});qc.invalidateQueries({queryKey:["products"]});reset();toast.success("Review saved");},onError:e=>toast.error(errorMessage(e))});
 const remove=useMutation({mutationFn:()=>api.delete(`/reviews/${id}`),onSuccess:()=>{qc.invalidateQueries({queryKey:["reviews",id]});qc.invalidateQueries({queryKey:["product"]});toast.success("Review removed");},onError:e=>toast.error(errorMessage(e))});
 return <section><h2>Customer reviews</h2>{query.isPending?<Loading/>:query.isError?<Failure error={query.error} retry={query.refetch}/>:query.data.length?query.data.map(r=><article className="panel" key={r._id}><strong>{r.user?.name||"Customer"} · ★ {r.rating}/5</strong><p>{r.comment}</p>{user?.id===r.user?._id&&<div className="row"><button className="secondary" onClick={()=>reset({rating:r.rating,comment:r.comment})}>Edit</button><button className="secondary" onClick={()=>remove.mutate()}>Delete</button></div>}</article>):<Empty text="No reviews yet."/>}
 {user?.role==="customer"&&<form className="panel" onSubmit={handleSubmit(v=>update.mutate(v))}><h3>Review your purchase</h3><p className="muted">Only customers with a delivered order can submit a review.</p><Field label="Rating" error={errors.rating?.message}><select {...register("rating")}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></Field><Field label="Comment" error={errors.comment?.message}><textarea {...register("comment")}/></Field><button disabled={update.isPending}>Save review</button></form>}</section>;
}
export default function Detail(){
 const {slug}=useParams(),query=useQuery({queryKey:["product",slug],queryFn:()=>api.get(`/products/${slug}`).then(r=>r.data)});
 const [selected,setSelected]=useState(0),user=useAuth(s=>s.user),guest=useGuestCart(),cart=useServerCart(),mutation=useCartMutation();
 if(query.isPending)return <Loading/>;if(query.isError)return <Failure error={query.error} retry={query.refetch}/>;
 const {product,related}=query.data;
 const quantity=(user?cart.data?.items:guest.items)?.find(i=>i.productId===product._id)?.quantity||0;
 function add(){if(quantity>=product.stock)return toast.error("Stock limit reached");if(user)mutation.mutate({productId:product._id,quantity:quantity+1});else{guest.setItem(product,quantity+1);toast.success("Added to cart");}}
 return <><div className="detail"><div><Photo url={product.images?.[selected]||product.images?.[0]} name={product.name}/><div className="row thumbnails">{product.images?.map((im,i)=><button key={im} className="secondary" aria-label={`View image ${i+1}`} onClick={()=>setSelected(i)}><Photo url={im} name={product.name}/></button>)}</div></div>
 <div><small>{product.category?.name}</small><h1>{product.name}</h1><p>★ {product.avgRating||0} ({product.reviewCount||0})</p><h2>{money(product.price)}</h2><p>{product.description}</p><p className="muted">{product.stock? `${product.stock} available`:"Out of stock"} · SKU {product.sku}</p><button onClick={add} disabled={product.stock<=quantity||mutation.isPending}>{product.stock?"Add to cart":"Sold out"}</button></div></div>
 <h2>Related products</h2><div className="grid">{related.map(p=><ProductCard key={p._id} product={p}/>)}</div><Reviews id={product._id}/></>;
}