import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD to seed the admin user");
  }
  await db.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: {
      email,
      name: "Admin",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(password, 12),
      emailVerified: new Date(),
    },
  });
  console.log(`Admin ready: ${email}`);

  if (process.env.SEED_SAMPLE === "1") await seedSample();
}

// Placeholder catalogue for development. Replace with the real services.
async function seedSample() {
  const imei = [{ key: "imei", label: "IMEI", type: "imei", required: true }];
  const cats = [
    {
      slug: "imei-services",
      name: "IMEI Services",
      services: [
        { slug: "sample-network-unlock", name: "Sample Network Unlock", price: 49900, deliveryType: "MANUAL" as const, deliveryTime: "1-3 days", fields: imei },
        { slug: "sample-imei-check", name: "Sample IMEI Check", price: 9900, deliveryType: "MANUAL" as const, deliveryTime: "1-6 hours", fields: imei },
      ],
    },
    {
      slug: "tool-activations",
      name: "Tool Activations",
      services: [
        { slug: "sample-tool-licence", name: "Sample Tool Licence (1 year)", price: 149900, resellerPrice: 129900, deliveryType: "LICENSE_KEY" as const, fields: [] },
        { slug: "sample-tool-credits", name: "Sample Tool Credits (10)", price: 79900, deliveryType: "MANUAL" as const, deliveryTime: "5-30 minutes", fields: [{ key: "username", label: "Tool username", type: "text", required: true }, { key: "email", label: "Account email", type: "email", required: false }] },
      ],
    },
  ];
  for (const [i, c] of cats.entries()) {
    const cat = await db.serviceCategory.upsert({
      where: { slug: c.slug },
      update: {},
      create: { slug: c.slug, name: c.name, sortOrder: i },
    });
    for (const s of c.services) {
      const service = await db.service.upsert({
        where: { slug: s.slug },
        update: {},
        create: { ...s, categoryId: cat.id, description: "Sample service for development." },
      });
      if (s.deliveryType === "LICENSE_KEY" && (await db.licenseKey.count({ where: { serviceId: service.id } })) === 0) {
        await db.licenseKey.createMany({
          data: Array.from({ length: 3 }, (_, n) => ({ serviceId: service.id, key: `SAMPLE-KEY-000${n + 1}` })),
        });
      }
    }
  }
  console.log("Sample catalogue ready");
}

main().finally(() => db.$disconnect());
