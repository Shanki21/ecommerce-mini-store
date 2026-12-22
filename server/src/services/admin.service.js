import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
const revenueMatch={status:{$in:["paid","shipped","delivered"]}};
export async function dashboard(){
 const today=new Date();today.setUTCHours(0,0,0,0);
 const week=new Date(today);week.setUTCDate(week.getUTCDate()-6);
 const [revenue,ordersToday,topProducts,lowStock,revenueByDay]=await Promise.all([
  Order.aggregate([{$match:revenueMatch},{$group:{_id:null,total:{$sum:"$total"}}}]),
  Order.countDocuments({createdAt:{$gte:today}}),
  Order.aggregate([{$match:revenueMatch},{$unwind:"$items"},{$group:{_id:"$items.product",name:{$first:"$items.name"},quantity:{$sum:"$items.quantity"}}},{$sort:{quantity:-1}},{$limit:5}]),
  Product.find({isDeleted:false,stock:{$lt:5}}).select("name stock").sort({stock:1}).lean(),
  Order.aggregate([{$match:{...revenueMatch,paidAt:{$gte:week}}},{$group:{_id:{$dateToString:{format:"%Y-%m-%d",date:"$paidAt",timezone:"UTC"}},total:{$sum:"$total"}}},{$sort:{_id:1}}])
 ]);
 return {totalRevenue:revenue[0]?.total||0,ordersToday,topProducts,lowStock,revenueByDay};
}
export async function orders(q){
 const filter={};if(q.status)filter.status=q.status;
 if(q.from||q.to){
  filter.createdAt={};
  if(q.from)filter.createdAt.$gte=new Date(q.from+"T00:00:00.000Z");
  if(q.to)filter.createdAt.$lte=new Date(q.to+"T23:59:59.999Z");
 }
 return Order.find(filter).populate("user","name email").sort({createdAt:-1}).limit(200).lean();
}
export async function status(id,status){
 const previous=status==="shipped"?"paid":"shipped";
 // Only adjacent transitions are allowed. Never ship a cancelling order.
 const result=await Order.findOneAndUpdate({_id:id,status:previous,cancellationRequested:{$ne:true}},{status},{returnDocument:"after"});
 if(!result)throw new AppError("Invalid status transition or order not found",409);
 return result;
}
export const users=()=>User.find().select("name email role isActive createdAt").sort({createdAt:-1}).limit(200).lean();
export async function deactivate(id){
 const user=await User.findOneAndUpdate({_id:id,role:"customer"},{$set:{isActive:false,refreshTokenHash:null,refreshTokenExpiresAt:null}},{returnDocument:"after"});
 if(!user)throw new AppError("Customer not found",404);
}
