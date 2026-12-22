import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Link, NavLink, Navigate, Outlet, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./features/auth/store";
import { useGuestCart } from "./features/cart/store";
import { api, refreshSession } from "./lib/api";
import { Loading } from "./components/ui";
import toast from "react-hot-toast";
const Catalog = lazy(()=>import("./features/products/Catalog.jsx"));
const Detail = lazy(()=>import("./features/products/Detail.jsx"));
const AuthPage = lazy(()=>import("./features/auth/AuthPage.jsx"));
const Cart = lazy(()=>import("./features/cart/Cart.jsx"));
const Checkout = lazy(()=>import("./features/orders/Checkout.jsx"));
const Orders = lazy(()=>import("./features/orders/Orders.jsx"));
const Order = lazy(()=>import("./features/orders/Order.jsx"));
const Admin = lazy(()=>import("./features/admin/Admin.jsx"));
const Profile = lazy(()=>import("./features/auth/Profile.jsx"));

function Guard({admin=false}) {
 const {ready,user}=useAuth();
 if(!ready)return <Loading/>;
 if(!user)return <Navigate to="/login" replace/>;
 if(admin && user.role!=="admin") return <Navigate to="/" replace/>;
 return <Outlet/>;
}
function Layout(){
 const user=useAuth(s=>s.user);
 const guestCount=useGuestCart(s=>s.items.reduce((n,i)=>n+i.quantity,0));
 const qc=useQueryClient(), navigate=useNavigate();
 async function logout() {
  try {
    await api.post("/auth/logout");

    // Clear the authenticated user and cached private data.
    useAuth.getState().clear();
    qc.removeQueries({
      predicate: q => ["cart", "orders", "order", "admin", "profile"]
        .includes(q.queryKey[0])
    });

    navigate("/login", { replace: true });
    toast.success("Logged out");
  } catch {
    toast.error("Logout failed; try again");
  }
}
 return <><header><Link className="logo" to="/">MINI<span>STORE.</span></Link><nav>
 <NavLink to="/products">Shop</NavLink><NavLink to="/cart">Cart{!user && guestCount>0 ? ` (${guestCount})`:""}</NavLink>
 {user ? <><NavLink to="/orders">Orders</NavLink><NavLink to="/profile">Profile</NavLink>{user.role==="admin" && <NavLink to="/admin">Admin</NavLink>}<button className="link" onClick={logout}>Logout</button></> : <NavLink to="/login">Login</NavLink>}
 </nav></header><main><Outlet/></main><footer>MINISTORE • Demo storefront • Stripe test payments only</footer></>;
}
export default function App(){
  useEffect(() => {
    // Restore the user's session in parallel with public page rendering.
    refreshSession().catch(() => {});
  }, []);
 return <Suspense fallback={<Loading/>}><Routes>
 <Route element={<Layout/>}>
 <Route index element={<Catalog home/>}/>
 <Route path="products" element={<Catalog/>}/>
 <Route path="products/:slug" element={<Detail/>}/>
 <Route path="cart" element={<Cart/>}/>
 <Route path="login" element={<AuthPage key="login"/>}/>
 <Route path="register" element={<AuthPage key="register" registerMode/>}/>
 <Route element={<Guard/>}><Route path="checkout" element={<Checkout/>}/><Route path="orders" element={<Orders/>}/><Route path="orders/:id" element={<Order/>}/><Route path="profile" element={<Profile/>}/></Route>
 <Route element={<Guard admin/>}><Route path="admin" element={<Admin/>}/></Route>
 <Route path="*" element={<Navigate to="/" replace/>}/>
 </Route></Routes></Suspense>;
}
