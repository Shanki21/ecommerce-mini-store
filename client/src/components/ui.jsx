import { Link } from "react-router-dom";
import { errorMessage } from "../lib/api";
export const money = cents => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format((cents || 0)/100);
export function Loading(){ return <div className="skeleton" role="status" aria-label="Loading"><span/><span/><span/></div>; }
export function Failure({error, retry}){return <div className="panel" role="alert"><strong>{errorMessage(error)}</strong>{retry && <button onClick={retry}>Try again</button>}</div>}
export function Empty({text="Nothing here yet."}){ return <div className="panel empty">{text}</div>; }
export function Field({label,error,children}){return <label className="field"><span>{label}</span>{children}{error && <small className="error">{error}</small>}</label>}
export function Photo({url,name=""}){return url ? <img loading="lazy" width="400" height="280" className="photo" src={url} alt={name} /> : <div className="photo placeholder" role="img" aria-label={name || "No image"}>◇</div>}
export function ProductCard({product}){return <Link className="card" to={`/products/${product.slug}`}><Photo url={product.images?.[0]} name={product.name}/><div className="card-body"><small>{product.category?.name || "Store"}</small><strong>{product.name}</strong><div className="row"><b>{money(product.price)}</b><span className={product.stock ? "badge" : "badge muted"}>{product.stock ? "In stock" : "Sold out"}</span></div><small>★ {product.avgRating || 0} ({product.reviewCount || 0})</small></div></Link>;}
