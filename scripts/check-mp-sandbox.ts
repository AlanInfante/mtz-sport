// Smoke test for Mercado Pago sandbox credentials: creates a $1 Preference, reads it back by id.
// Run with `pnpm check:mp-sandbox`. Standalone script, so it loads .env itself.
import { MercadoPagoConfig, Preference } from "mercadopago";

try {
  process.loadEnvFile();
} catch {
  // CI provides real environment variables directly
}

const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
if (!accessToken) {
  console.error("MERCADOPAGO_ACCESS_TOKEN is not set");
  process.exit(1);
}

const preference = new Preference(new MercadoPagoConfig({ accessToken }));

async function main() {
  try {
    const created = await preference.create({
      body: {
        items: [
          {
            id: "sandbox-smoke-test",
            title: "MTZ Sport sandbox smoke test",
            quantity: 1,
            unit_price: 1,
            currency_id: "ARS",
          },
        ],
      },
    });
    if (!created.id) throw new Error("Mercado Pago did not return a preference id");
    const fetched = await preference.get({ preferenceId: created.id });
    if (fetched.id !== created.id) throw new Error("Read-back id does not match created id");
    console.log(`OK: created and read back preference ${created.id}`);
  } catch (error) {
    console.error("Mercado Pago sandbox check failed:", error);
    process.exit(1);
  }
}

main();
