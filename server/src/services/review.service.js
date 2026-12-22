import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import AppError from "../utils/AppError.js";
import { invalidateCatalog } from "./cache.service.js";

// Keep the denormalized rating synchronized in the same transaction.
async function updateRating(productId,session){
 const [summary]=await Review.aggregate([
  {$match:{product:new mongoose.Types.ObjectId(productId)}},
  {$group:{_id:null,avgRating:{$avg:"$rating"},reviewCount:{$sum:1}}}
 ]).session(session);
 await Product.updateOne({_id:productId},{
  avgRating:summary?.avgRating||0,reviewCount:summary?.reviewCount||0
 }).session(session);
}
export const list=productId=>Review.find({product:productId}).populate("user","name").sort({createdAt:-1}).lean();
export async function upsert(user,productId,data){
 await Review.init();
 await mongoose.connection.transaction(async session=>{
  const product=await Product.exists({_id:productId,isDeleted:false}).session(session);
  if(!product)throw new AppError("Product not found",404);
  const eligible=await Order.exists({user,status:"delivered","items.product":productId}).session(session);
  if(!eligible)throw new AppError("Only delivered purchasers may review",403);
  await Review.findOneAndUpdate({user,product:productId},{$set:data},{upsert:true,runValidators:true,session});
  await invalidateCatalog();
  await updateRating(productId,session);
 });
}
export async function remove(user,productId){
 await mongoose.connection.transaction(async session=>{
  await Review.deleteOne({user,product:productId}).session(session);
  await updateRating(productId,session);
 });
}
