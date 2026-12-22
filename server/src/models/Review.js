import mongoose from "mongoose";
const schema=new mongoose.Schema({
 user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},
 product:{type:mongoose.Schema.Types.ObjectId,ref:"Product",required:true},
 rating:{type:Number,required:true,min:1,max:5,validate:Number.isInteger},
 comment:{type:String,required:true,maxlength:1000}
},{timestamps:true});
schema.index({user:1,product:1},{unique:true});
export default mongoose.model("Review",schema);
