import * as service from "../services/admin.service.js";
export async function dashboard(req,res){res.json({success:true,...await service.dashboard()});}
export async function orders(req,res){res.json({success:true,orders:await service.orders(req.validated.query)});}
export async function status(req,res){const order=await service.status(req.validated.params.id,req.validated.body.status);res.json({success:true,order});}
export async function users(req,res){res.json({success:true,users:await service.users()});}
export async function deactivate(req,res){await service.deactivate(req.validated.params.id);res.json({success:true,message:"Account deactivated"});}
