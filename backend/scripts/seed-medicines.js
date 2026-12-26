import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const prisma = new PrismaClient();

const SUPPLIERS = [
  "Công ty CP Dược Hậu Giang (DHG Pharma)",
  "Công ty CP Traphaco",
  "Công ty CP Dược phẩm Imexpharm",
  "Công ty CP Pymepharco",
  "Công ty TNHH Sanofi-Aventis Việt Nam",
  "Công ty CP Dược - Trang thiết bị Y tế Bình Định (Bidiphar)",
  "Công ty TNHH Zuellig Pharma Việt Nam",
  "Công ty CP Dược phẩm OPC",
  "Công ty TNHH Mega Lifesciences Việt Nam",
  "Công ty CP Dược phẩm Boston Việt Nam",
];

// 66 loại thuốc phổ biến theo các chuyên khoa của MediUTE
const MEDICINES = [
  // 1. Hạ sốt - Giảm đau - Kháng viêm (8)
  {
    name: "Paracetamol 500mg (Hapacol)",
    unit: "Viên",
    price: 1500,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Hạ sốt, giảm đau nhẹ đến vừa (đau đầu, đau răng, đau cơ, cảm cúm).",
  },
  {
    name: "Paracetamol 650mg",
    unit: "Viên",
    price: 2000,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Hạ sốt, giảm đau dành cho người lớn.",
  },
  {
    name: "Paracetamol 250mg (gói bột trẻ em)",
    unit: "Gói",
    price: 3500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Thuốc hạ sốt, giảm đau dạng bột pha uống vị cam cho trẻ em.",
  },
  {
    name: "Efferalgan 500mg (viên sủi)",
    unit: "Viên",
    price: 4000,
    minimum_stock: 50,
    issue_strategy: "FEFO",
    description: "Paracetamol sủi bọt giúp hạ sốt, giảm đau nhanh.",
  },
  {
    name: "Ibuprofen 400mg",
    unit: "Viên",
    price: 3000,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Kháng viêm không steroid (NSAID), giảm đau, hạ sốt, giảm viêm khớp.",
  },
  {
    name: "Meloxicam 7.5mg",
    unit: "Viên",
    price: 5500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Kháng viêm, giảm đau xương khớp, thoái hóa khớp, viêm cột sống.",
  },
  {
    name: "Celecoxib 200mg",
    unit: "Viên",
    price: 12000,
    minimum_stock: 40,
    issue_strategy: "FEFO",
    description: "NSAID chọn lọc COX-2, giảm đau kháng viêm ít gây kích ứng dạ dày.",
  },
  {
    name: "Diclofenac 50mg",
    unit: "Viên",
    price: 2500,
    minimum_stock: 50,
    issue_strategy: "FEFO",
    description: "Giảm đau, kháng viêm trong chấn thương phần mềm và bệnh lý cơ xương khớp.",
  },

  // 2. Kháng sinh - Kháng nấm - Kháng virus (8)
  {
    name: "Amoxicillin 500mg",
    unit: "Viên",
    price: 3500,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Kháng sinh nhóm Penicillin điều trị nhiễm khuẩn hô hấp, tai mũi họng, tiết niệu.",
  },
  {
    name: "Augmentin 1g (Amoxicillin/Clavulanate)",
    unit: "Viên",
    price: 18500,
    minimum_stock: 50,
    issue_strategy: "FEFO",
    description: "Kháng sinh phổ rộng điều trị viêm xoang, viêm amidan, viêm phế quản nhiễm khuẩn.",
  },
  {
    name: "Augmentin 625mg",
    unit: "Viên",
    price: 13000,
    minimum_stock: 50,
    issue_strategy: "FEFO",
    description: "Kháng sinh phối hợp dùng cho nhiễm khuẩn đường hô hấp và mô mềm.",
  },
  {
    name: "Cefuroxim 500mg",
    unit: "Viên",
    price: 9500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Kháng sinh Cephalosporin thế hệ 2 điều trị viêm họng, viêm phổi, nhiễm khuẩn tiết niệu.",
  },
  {
    name: "Azithromycin 500mg",
    unit: "Viên",
    price: 14000,
    minimum_stock: 40,
    issue_strategy: "FEFO",
    description: "Kháng sinh nhóm Macrolid dùng trong nhiễm khuẩn hô hấp và da.",
  },
  {
    name: "Ciprofloxacin 500mg",
    unit: "Viên",
    price: 6500,
    minimum_stock: 50,
    issue_strategy: "FEFO",
    description: "Kháng sinh nhóm Quinolon điều trị nhiễm khuẩn đường tiết niệu, tiêu hóa.",
  },
  {
    name: "Fluconazole 150mg",
    unit: "Viên",
    price: 16000,
    minimum_stock: 30,
    issue_strategy: "FEFO",
    description: "Thuốc kháng nấm đường uống điều trị nhiễm nấm Candida.",
  },
  {
    name: "Acyclovir 400mg",
    unit: "Viên",
    price: 4500,
    minimum_stock: 40,
    issue_strategy: "FEFO",
    description: "Thuốc kháng virus điều trị Herpes simplex và zona thần kinh.",
  },

  // 3. Tiêu hóa - Gan mật (8)
  {
    name: "Omeprazole 20mg",
    unit: "Viên",
    price: 4000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Ức chế bơm proton (PPI), giảm tiết acid dạ dày, điều trị trào ngược và viêm loét.",
  },
  {
    name: "Esomeprazole 40mg (Nexium)",
    unit: "Viên",
    price: 18000,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Điều trị trào ngược dạ dày thực quản (GERD) và loét dạ dày tá tràng.",
  },
  {
    name: "Phosphalugel (gói sữa dạ dày)",
    unit: "Gói",
    price: 5500,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Trung hòa acid dịch vị, bảo vệ niêm mạc dạ dày, giảm ợ nóng, đau rát thượng vị.",
  },
  {
    name: "Domperidone 10mg",
    unit: "Viên",
    price: 2500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Giảm buồn nôn, nôn, đầy bụng, chậm tiêu.",
  },
  {
    name: "Smecta 3g (Diosmectite)",
    unit: "Gói",
    price: 5000,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Điều trị triệu chứng tiêu chảy cấp và mạn tính ở người lớn và trẻ em.",
  },
  {
    name: "Men vi sinh Enterogermina 2 tỷ bào tử",
    unit: "Ống",
    price: 9500,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Bổ sung lợi khuẩn đường ruột, hỗ trợ phục hồi hệ vi sinh sau dùng kháng sinh.",
  },
  {
    name: "Oresol 245 (gói bù điện giải)",
    unit: "Gói",
    price: 3000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Bù nước và chất điện giải trong tiêu chảy, sốt cao, nôn mửa.",
  },
  {
    name: "Spasmaverine 40mg (Alverine)",
    unit: "Viên",
    price: 3500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Chống co thắt cơ trơn đường tiêu hóa, giảm đau quặn bụng và hội chứng ruột kích thích.",
  },

  // 4. Hô hấp - Tai Mũi Họng (7)
  {
    name: "Acetylcysteine 200mg",
    unit: "Gói",
    price: 4500,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Tiêu nhầy, làm loãng đờm trong viêm phế quản cấp và mạn tính.",
  },
  {
    name: "Ambroxol 30mg",
    unit: "Viên",
    price: 2500,
    minimum_stock: 70,
    issue_strategy: "FEFO",
    description: "Hỗ trợ long đờm, giảm ho có đờm trong các bệnh lý đường hô hấp.",
  },
  {
    name: "Dextromethorphan 15mg",
    unit: "Viên",
    price: 2000,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Giảm ho khan, ho kích ứng kéo dài không có đờm.",
  },
  {
    name: "Salbutamol xịt 100mcg (Ventolin)",
    unit: "Bình",
    price: 115000,
    minimum_stock: 20,
    issue_strategy: "FEFO",
    description: "Giãn phế quản tác dụng nhanh, cắt cơn khó thở do hen phế quản.",
  },
  {
    name: "Budesonide/Formoterol xịt (Symbicort 160/4.5)",
    unit: "Bình",
    price: 420000,
    minimum_stock: 15,
    issue_strategy: "FEFO",
    description: "Thuốc kiểm soát dự phòng hen phế quản và COPD.",
  },
  {
    name: "Xịt mũi Fluticasone (Avamys 27.5mcg)",
    unit: "Lọ",
    price: 235000,
    minimum_stock: 20,
    issue_strategy: "FEFO",
    description: "Corticosteroid xịt mũi điều trị viêm mũi dị ứng và viêm xoang.",
  },
  {
    name: "Nước muối sinh lý NaCl 0.9% (500ml)",
    unit: "Chai",
    price: 12000,
    minimum_stock: 50,
    issue_strategy: "FIFO",
    description: "Rửa mũi, súc họng và vệ sinh vết thương ngoài da.",
  },

  // 5. Tim mạch - Huyết áp - Lipid máu (7)
  {
    name: "Amlodipine 5mg",
    unit: "Viên",
    price: 3500,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Chẹn kênh canxi, kiểm soát tăng huyết áp và đau thắt ngực ổn định.",
  },
  {
    name: "Losartan 50mg",
    unit: "Viên",
    price: 6000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Đối kháng thụ thể Angiotensin II, điều trị tăng huyết áp và bảo vệ thận.",
  },
  {
    name: "Valsartan 80mg",
    unit: "Viên",
    price: 11000,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Hạ huyết áp và hỗ trợ điều trị suy tim.",
  },
  {
    name: "Bisoprolol 5mg",
    unit: "Viên",
    price: 7500,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Chẹn beta chọn lọc, kiểm soát nhịp tim, huyết áp và suy tim.",
  },
  {
    name: "Atorvastatin 20mg",
    unit: "Viên",
    price: 8500,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Nhóm Statin giảm cholesterol máu, phòng ngừa biến cố tim mạch.",
  },
  {
    name: "Rosuvastatin 10mg",
    unit: "Viên",
    price: 11500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Hạ LDL-cholesterol và triglyceride trong rối loạn lipid máu.",
  },
  {
    name: "Aspirin 81mg (bao tan trong ruột)",
    unit: "Viên",
    price: 2000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Chống kết tập tiểu cầu liều thấp, dự phòng huyết khối tim mạch.",
  },

  // 6. Nội tiết - Đái tháo đường (4)
  {
    name: "Metformin 500mg (Glucophage)",
    unit: "Viên",
    price: 3000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Thuốc điều trị nền tảng đái tháo đường type 2, cải thiện độ nhạy insulin.",
  },
  {
    name: "Metformin 850mg",
    unit: "Viên",
    price: 4500,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Kiểm soát đường huyết cho bệnh nhân đái tháo đường type 2.",
  },
  {
    name: "Gliclazide MR 30mg",
    unit: "Viên",
    price: 6500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Kích thích tiết insulin, hỗ trợ kiểm soát đường huyết phóng thích kéo dài.",
  },
  {
    name: "Levothyroxine 50mcg",
    unit: "Viên",
    price: 3500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Hormone tuyến giáp thay thế điều trị suy giáp.",
  },

  // 7. Thần kinh - Tiền đình - Giấc ngủ (5)
  {
    name: "Betahistine 16mg",
    unit: "Viên",
    price: 7000,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Điều trị chóng mặt, ù tai do rối loạn tiền đình và hội chứng Ménière.",
  },
  {
    name: "Cinnarizine 25mg",
    unit: "Viên",
    price: 2000,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Giảm chóng mặt, say tàu xe và rối loạn tuần hoàn tiền đình.",
  },
  {
    name: "Piracetam 800mg",
    unit: "Viên",
    price: 4500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Hỗ trợ tăng cường tuần hoàn não, cải thiện trí nhớ và chóng mặt.",
  },
  {
    name: "Gabapentin 300mg",
    unit: "Viên",
    price: 7500,
    minimum_stock: 40,
    issue_strategy: "FEFO",
    description: "Giảm đau thần kinh ngoại biên, tê bì chân tay, đau sau zona.",
  },
  {
    name: "Melatonin 3mg",
    unit: "Viên",
    price: 5500,
    minimum_stock: 50,
    issue_strategy: "FEFO",
    description: "Hỗ trợ điều hòa giấc ngủ, giảm khó ngủ nhẹ.",
  },

  // 8. Dị ứng - Da liễu (6)
  {
    name: "Cetirizine 10mg",
    unit: "Viên",
    price: 2000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Kháng histamine thế hệ 2, điều trị viêm mũi dị ứng, mề đay, ngứa.",
  },
  {
    name: "Loratadine 10mg",
    unit: "Viên",
    price: 2500,
    minimum_stock: 80,
    issue_strategy: "FEFO",
    description: "Giảm triệu chứng dị ứng ít gây buồn ngủ.",
  },
  {
    name: "Fexofenadine 180mg",
    unit: "Viên",
    price: 7500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Kháng dị ứng kéo dài, hiệu quả cho mề đay mạn tính và viêm mũi dị ứng.",
  },
  {
    name: "Kem bôi Clotrimazole 1% (20g)",
    unit: "Tuýp",
    price: 25000,
    minimum_stock: 30,
    issue_strategy: "FEFO",
    description: "Thuốc kháng nấm bôi ngoài da điều trị hắc lào, nấm kẽ, lang ben.",
  },
  {
    name: "Kem bôi Hydrocortisone 1% (15g)",
    unit: "Tuýp",
    price: 28000,
    minimum_stock: 30,
    issue_strategy: "FEFO",
    description: "Giảm ngứa, sưng đỏ trong viêm da cơ địa, côn trùng cắn, chàm nhẹ.",
  },
  {
    name: "Gel bôi Clindamycin 1% (15g)",
    unit: "Tuýp",
    price: 55000,
    minimum_stock: 25,
    issue_strategy: "FEFO",
    description: "Điều trị mụn trứng cá viêm mức độ nhẹ đến trung bình.",
  },

  // 9. Cơ xương khớp - Giãn cơ (4)
  {
    name: "Eperisone 50mg (Myonal)",
    unit: "Viên",
    price: 6500,
    minimum_stock: 60,
    issue_strategy: "FEFO",
    description: "Giãn cơ vân, giảm co cứng vai gáy và đau thắt lưng.",
  },
  {
    name: "Alpha Choay (Chymotrypsin)",
    unit: "Viên",
    price: 3000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Kháng viêm, giảm phù nề sau chấn thương, bong gân, viêm họng.",
  },
  {
    name: "Glucosamine Sulfate 500mg",
    unit: "Viên",
    price: 5000,
    minimum_stock: 60,
    issue_strategy: "FIFO",
    description: "Hỗ trợ tái tạo sụn khớp và giảm đau trong thoái hóa khớp gối.",
  },
  {
    name: "Gel bôi Voltaren Emulgel 1% (20g)",
    unit: "Tuýp",
    price: 68000,
    minimum_stock: 25,
    issue_strategy: "FEFO",
    description: "Gel giảm đau kháng viêm tại chỗ cho bong gân, căng cơ, đau khớp.",
  },

  // 10. Tiết niệu - Nam khoa (3)
  {
    name: "Tamsulosin 0.4mg",
    unit: "Viên",
    price: 15000,
    minimum_stock: 40,
    issue_strategy: "FEFO",
    description: "Giảm triệu chứng rối loạn tiểu tiện do phì đại lành tính tuyến tiền liệt.",
  },
  {
    name: "Nitrofurantoin 100mg",
    unit: "Viên",
    price: 5500,
    minimum_stock: 40,
    issue_strategy: "FEFO",
    description: "Kháng khuẩn đường tiết niệu điều trị viêm bàng quang cấp không biến chứng.",
  },
  {
    name: "Viên sỏi thận Kim Tiền Thảo",
    unit: "Viên",
    price: 2500,
    minimum_stock: 80,
    issue_strategy: "FIFO",
    description: "Thảo dược hỗ trợ lợi tiểu và phòng ngừa sỏi tiết niệu.",
  },

  // 11. Vitamin - Khoáng chất - Bổ trợ - Vật tư (6)
  {
    name: "Vitamin C 500mg",
    unit: "Viên",
    price: 1500,
    minimum_stock: 100,
    issue_strategy: "FIFO",
    description: "Tăng cường sức đề kháng, hỗ trợ hấp thu sắt và chống oxy hóa.",
  },
  {
    name: "Vitamin D3 1000 IU",
    unit: "Viên",
    price: 3000,
    minimum_stock: 60,
    issue_strategy: "FIFO",
    description: "Bổ sung Vitamin D3 hỗ trợ hấp thu canxi và chắc khỏe xương.",
  },
  {
    name: "Canxi + Vitamin D3 (Calci-D)",
    unit: "Viên",
    price: 4500,
    minimum_stock: 80,
    issue_strategy: "FIFO",
    description: "Phòng ngừa loãng xương và bổ sung canxi cho người lớn tuổi.",
  },
  {
    name: "Vitamin B Complex (3B: B1-B6-B12)",
    unit: "Viên",
    price: 2000,
    minimum_stock: 100,
    issue_strategy: "FEFO",
    description: "Hỗ trợ giảm mệt mỏi, tê bì dây thần kinh và phục hồi thể trạng.",
  },
  {
    name: "Sắt + Axit Folic (Sắt hữu cơ)",
    unit: "Viên",
    price: 4000,
    minimum_stock: 60,
    issue_strategy: "FIFO",
    description: "Dự phòng và hỗ trợ điều trị thiếu máu thiếu sắt.",
  },
  {
    name: "Kẽm Gluconate 70mg (Zinc)",
    unit: "Viên",
    price: 2500,
    minimum_stock: 60,
    issue_strategy: "FIFO",
    description: "Bổ sung kẽm hỗ trợ miễn dịch, da liễu và phục hồi tiêu chảy ở trẻ.",
  },
];

function addDays(base, days) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function roundToHundreds(value) {
  return Math.max(500, Math.round(value / 100) * 100);
}

async function seedMedicines() {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const clinics = await prisma.clinics.findMany({
    where: { is_active: true },
    orderBy: { id: "asc" },
    select: { id: true, name: true },
  });

  if (clinics.length === 0) {
    console.warn("No active clinics found. Seeding medicine catalog only (no inventory batches).");
  }

  let medicinesCreated = 0;
  let medicinesExisting = 0;
  let batchesCreated = 0;
  let transactionsCreated = 0;

  for (let i = 0; i < MEDICINES.length; i += 1) {
    const item = MEDICINES[i];
    let medicine = await prisma.medicines.findFirst({
      where: { name: item.name },
    });

    if (!medicine) {
      medicine = await prisma.medicines.create({
        data: {
          name: item.name,
          unit: item.unit,
          price: item.price,
          minimum_stock: item.minimum_stock,
          issue_strategy: item.issue_strategy,
          description: item.description,
        },
      });
      medicinesCreated += 1;
    } else {
      medicinesExisting += 1;
    }

    const baseUnitCost = roundToHundreds(item.price * (0.62 + (i % 5) * 0.03));

    for (let c = 0; c < clinics.length; c += 1) {
      const clinic = clinics[c];
      const supplier = SUPPLIERS[(i + c) % SUPPLIERS.length];

      // Đa dạng hóa trạng thái lô để demo & kiểm thử kho thuốc:
      // - Một số thuốc tồn kho thấp tại cơ sở 0 (dưới minimum_stock)
      // - Một số thuốc có lô cận hạn (20-45 ngày)
      // - Vài thuốc có 1 lô đã hết hạn & bị khóa
      const isLowStockCase = c === 0 && i % 11 === 3;
      const isNearExpiryCase = c === 0 && i % 9 === 1;
      const hasExpiredBatch = c === 0 && (i === 4 || i === 18 || i === 33);

      const plannedBatches = [];

      if (isLowStockCase) {
        const qty = Math.max(2, Math.floor(item.minimum_stock * 0.35));
        plannedBatches.push({
          suffix: "A",
          expires_at: addDays(today, 240 + (i % 6) * 30),
          received_at: addDays(today, -60),
          quantity: qty,
          unit_cost: baseUnitCost,
          is_locked: false,
          note: "Seed lô tồn kho thấp (kiểm thử cảnh báo chạm ngưỡng)",
        });
      } else {
        const qtyA =
          item.unit === "Bình" || item.unit === "Lọ" || item.unit === "Tuýp"
            ? 20 + (i % 4) * 10
            : item.minimum_stock + 40 + (i % 5) * 30;
        const daysToExpiryA = isNearExpiryCase
          ? 20 + (i % 25)
          : 270 + ((i * 17 + c * 43) % 450);

        plannedBatches.push({
          suffix: "A",
          expires_at: addDays(today, daysToExpiryA),
          received_at: addDays(today, -(90 + (i % 30))),
          quantity: qtyA,
          unit_cost: baseUnitCost,
          is_locked: false,
          note: isNearExpiryCase
            ? "Seed lô cận hạn (kiểm thử ưu tiên FEFO)"
            : "Seed nhập kho định kỳ lô A",
        });

        // Tạo thêm lô B (hạn xa hơn) cho khoảng 60% thuốc để kiểm thử xuất nhiều lô FEFO/FIFO
        if ((i + c) % 5 !== 0) {
          const qtyB =
            item.unit === "Bình" || item.unit === "Lọ" || item.unit === "Tuýp"
              ? 15 + (i % 3) * 10
              : Math.max(40, Math.floor(item.minimum_stock * 1.2) + (i % 4) * 20);
          plannedBatches.push({
            suffix: "B",
            expires_at: addDays(today, 540 + ((i * 23 + c * 31) % 360)),
            received_at: addDays(today, -(15 + (i % 20))),
            quantity: qtyB,
            unit_cost: roundToHundreds(baseUnitCost * 1.03),
            is_locked: false,
            note: "Seed nhập kho bổ sung lô B",
          });
        }
      }

      if (hasExpiredBatch) {
        plannedBatches.push({
          suffix: "EXP",
          expires_at: addDays(today, -(15 + (i % 20))),
          received_at: addDays(today, -400),
          quantity: Math.max(5, Math.floor(item.minimum_stock * 0.2)),
          unit_cost: baseUnitCost,
          is_locked: true,
          note: "Seed lô đã hết hạn và bị khóa",
        });
      }

      for (const batchSpec of plannedBatches) {
        const batchCode = `LOT-${String(medicine.id).padStart(3, "0")}-C${clinic.id}-${batchSpec.suffix}`;
        const existingBatch = await prisma.inventory_batches.findUnique({
          where: {
            medicine_id_batch_code: {
              medicine_id: medicine.id,
              batch_code: batchCode,
            },
          },
        });

        if (existingBatch) continue;

        const createdBatch = await prisma.inventory_batches.create({
          data: {
            medicine_id: medicine.id,
            clinic_id: clinic.id,
            batch_code: batchCode,
            received_at: batchSpec.received_at,
            expires_at: batchSpec.expires_at,
            quantity_received: batchSpec.quantity,
            quantity_remaining: batchSpec.quantity,
            unit_cost: batchSpec.unit_cost,
            supplier,
            is_locked: batchSpec.is_locked,
          },
        });
        batchesCreated += 1;

        const tx = await prisma.inventory_transactions.create({
          data: {
            medicine_id: medicine.id,
            clinic_id: clinic.id,
            kind: "RECEIPT",
            quantity: batchSpec.quantity,
            reference_type: "SEED",
            reference_id: createdBatch.id,
            note: `${batchSpec.note} (${batchCode})`,
            actor_id: null,
            created_at: batchSpec.received_at,
          },
        });
        await prisma.inventory_allocations.create({
          data: {
            transaction_id: tx.id,
            batch_id: createdBatch.id,
            quantity: batchSpec.quantity,
          },
        });
        transactionsCreated += 1;
      }
    }
  }

  const [totalMedicines, totalBatches, totalTransactions] = await Promise.all([
    prisma.medicines.count(),
    prisma.inventory_batches.count(),
    prisma.inventory_transactions.count(),
  ]);

  console.log("Seed medicines & inventory completed:", {
    targetCatalogSize: MEDICINES.length,
    clinicsSeeded: clinics.map((c) => ({ id: c.id, name: c.name })),
    medicinesCreated,
    medicinesExisting,
    batchesCreated,
    transactionsCreated,
    totals: {
      medicines: totalMedicines,
      inventory_batches: totalBatches,
      inventory_transactions: totalTransactions,
    },
  });
}

seedMedicines()
  .catch((error) => {
    console.error("Seed medicines failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
