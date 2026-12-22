import {Link} from "react-router-dom";
import {useAuth} from "../auth/store";
import {useGuestCart} from "./store";
import {useServerCart,useCartMutation} from "./hooks";
import {Photo,Loading,Failure,Empty} from "../../components/ui";
import toast from "react-hot-toast";
import { money } from "../../lib/money.js";

export default function Cart(){
 const user=useAuth(s=>s.user),guest=useGuestCart(),query=useServerCart(),mutation=useCartMutation();
 if(user&&query.isPending)return <Loading/>;if(user&&query.isError)return <Failure error={query.error} retry={query.refetch}/>;
 const items=user?query.data.items:guest.items;
 const subtotal=user?query.data.subtotal:items.reduce((n,i)=>n+i.price*i.quantity,0);
 const shipping=subtotal===0||subtotal>=10000?0:499;
 function change(i,quantity){
  if(quantity>i.stock)return toast.error("Stock limit reached");
  if(user)return mutation.mutate({productId:i.productId,quantity});
  if(!quantity)guest.remove(i.productId);
  else guest.setItem({_id:i.productId,name:i.name,slug:i.slug,price:i.price,stock:i.stock,images:i.image?[i.image]:[]},quantity);
 }
 return <><h1>Your cart</h1>{!items.length?<Empty text="Your cart is empty. Explore the shop to find something you love."/>:<div className="detail"><section>{items.map(i=><div className="panel cart-line" key={i.productId}><Photo url={i.image} name={i.name}/><div><Link to={`/products/${i.slug}`}><strong>{i.name}</strong></Link><p>{money(i.price)}</p>{i.available===false&&<p className="error">Unavailable or insufficient stock</p>}<div className="row"><button disabled={mutation.isPending} onClick={()=>change(i,i.quantity-1)} aria-label="Decrease quantity">−</button><b>{i.quantity}</b><button disabled={mutation.isPending||i.quantity>=i.stock} onClick={()=>change(i,i.quantity+1)} aria-label="Increase quantity">+</button><button className="secondary" onClick={()=>change(i,0)}>Remove</button></div></div></div>)}</section><aside className="panel totals"><h2>Order summary</h2><div className="row"><span>Subtotal</span><strong>{money(subtotal)}</strong></div><div className="row"><span>Shipping</span><strong>{money(shipping)}</strong></div><hr/><div className="row"><b>Total</b><strong>{money(subtotal+shipping)}</strong></div>{user?(query.data.canCheckout?<Link className="button" to="/checkout">Checkout</Link>:<p className="error">Resolve unavailable products first.</p>):<Link className="button" to="/login">Login to checkout</Link>}</aside></div>}</>;
}
