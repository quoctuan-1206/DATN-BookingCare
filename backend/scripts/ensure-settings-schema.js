import "dotenv/config";
import prisma from "../src/config/prisma.js";

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS system_settings (
    id INT NOT NULL,
    site_name VARCHAR(150) NOT NULL DEFAULT 'MediUTE',
    support_email VARCHAR(150) NULL,
    hotline VARCHAR(50) NULL,
    address TEXT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`;

const SEED_ROW_SQL = `
  INSERT INTO system_settings (id, site_name, support_email, hotline, address)
  VALUES (1, 'MediUTE', 'support@mediute.vn', '1900 1234', 'TP. Hồ Chí Minh, Việt Nam')
  ON DUPLICATE KEY UPDATE id = id
`;

async function main() {
  await prisma.$executeRawUnsafe(CREATE_TABLE_SQL);
  await prisma.$executeRawUnsafe(SEED_ROW_SQL);
}

main().catch((error) => {
  console.error("Could not prepare system settings schema:", error.message);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
