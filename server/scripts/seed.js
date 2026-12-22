import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { connectDB } from "../src/config/database.js";
import User from "../src/models/User.js";
import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";

// Three categories, ten distinct products in each.
const catalog = [
  {
    name: "Electronics",
    items: [
      "Wireless Mouse", "Keyboard", "Headphones",
      "Bluetooth Speaker", "USB Hub", "Webcam",
      "Power Bank", "Charger", "Desk Lamp", "USB Cable"
    ]
  },
  {
    name: "Fashion",
    items: [
      "Classic T-Shirt", "Hoodie", "Jeans",
      "Sneakers", "Cap", "Jacket", "Backpack",
      "Sunglasses", "Belt", "Sweatshirt"
    ]
  },
  {
    name: "Home",
    items: [
      "Coffee Mug", "Water Bottle", "Cushion",
      "Wall Clock", "Desk Organizer", "Planter",
      "Notebook", "Storage Basket", "Towel", "Candle"
    ]
  }
];

const slugify = value =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-");

async function seed() {
  try {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password || password.length < 8) {
      throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env");
    }

    await connectDB();

    // Ensure our unique indexes exist before inserting records.
    await Promise.all([User.init(), Category.init(), Product.init()]);

    const passwordHash = await bcrypt.hash(password, 12);

    // Upsert makes the script repeatable without duplicate admins.
    await User.updateOne(
      { email },
      { $setOnInsert: {
        name: "Store Admin", passwordHash, role: "admin", isActive: true
      }},
      { upsert: true }
    );

    const operations = [];

    for (const group of catalog) {
      const category = await Category.findOneAndUpdate(
        { slug: slugify(group.name) },
        { $setOnInsert: { name: group.name } },
        { upsert: true, new: true }
      );

      group.items.forEach((name, index) => {
        const slug = slugify(name);

        operations.push({
          updateOne: {
            filter: { slug },
            update: {
              $setOnInsert: {
                name,
                description: `A quality ${name.toLowerCase()} for everyday use.`,
                category: category._id,
                price: 1999 + index * 500,
                stock: index === 0 ? 1 : 10 + index,
                sku: `${category.slug.toUpperCase()}-${index + 1}`,
                images: [],
                avgRating: 0,
                reviewCount: 0,
                isDeleted: false
              }
            },
            upsert: true
          }
        });
      });
    }

    // Run product upserts as a batch instead of 30 separate requests.
    await Product.bulkWrite(operations);

    console.log("Seed complete: 1 admin, 3 categories, 30 demo products");
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();