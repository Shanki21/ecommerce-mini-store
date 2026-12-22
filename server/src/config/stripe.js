import Stripe from "stripe";
import { env } from "./env.js";

// Initialize Stripe using our private test secret key.
export const stripe = new Stripe(env.STRIPE_SECRET_KEY);