import * as service from "../services/review.service.js";
export async function list(req,res){res.json({success:true,items:await service.list(req.validated.params.productId)});}
export async function upsert(req,res){await service.upsert(req.user._id,req.validated.params.productId,req.validated.body);res.json({success:true,message:"Review saved"});}
export async function remove(req,res){await service.remove(req.user._id,req.validated.params.productId);res.json({success:true,message:"Review removed"});}
