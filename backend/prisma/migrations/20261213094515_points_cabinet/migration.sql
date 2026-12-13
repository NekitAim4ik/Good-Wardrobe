-- CreateEnum
CREATE TYPE "PointKind" AS ENUM ('charity', 'container', 'exchange');

-- CreateEnum
CREATE TYPE "PointStatus" AS ENUM ('pending', 'open', 'temporarily_closed', 'closed', 'needs_review');

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('organizer', 'volunteer');

-- CreateEnum
CREATE TYPE "PointOpType" AS ENUM ('intake', 'issue', 'writeoff');

-- CreateEnum
CREATE TYPE "ShiftStatus" AS ENUM ('planned', 'cancelled');

-- CreateEnum
CREATE TYPE "SignupStatus" AS ENUM ('registered', 'cancelled', 'attended', 'absent');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'shift_cancelled';

-- AlterTable
ALTER TABLE "PointsEntry" ADD COLUMN     "pointOperationId" INTEGER;

-- CreateTable
CREATE TABLE "Point" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "kind" "PointKind" NOT NULL,
    "status" "PointStatus" NOT NULL DEFAULT 'open',
    "address" VARCHAR(250) NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "geoVerified" BOOLEAN NOT NULL DEFAULT false,
    "hoursText" VARCHAR(500) NOT NULL,
    "phone" VARCHAR(150),
    "website" VARCHAR(200),
    "canAccept" BOOLEAN NOT NULL DEFAULT true,
    "acceptsAllCategories" BOOLEAN NOT NULL DEFAULT false,
    "acceptedNote" VARCHAR(1000),
    "acceptRules" VARCHAR(1000),
    "canGive" BOOLEAN NOT NULL DEFAULT false,
    "giveConditions" VARCHAR(1000),
    "pointsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "issueCostPoints" INTEGER NOT NULL DEFAULT 1,
    "isTest" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Point_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PointStaff" (
    "id" SERIAL NOT NULL,
    "pointId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "role" "StaffRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointStaff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" SERIAL NOT NULL,
    "pointId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "condition" "ItemCondition" NOT NULL,
    "initialQuantity" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "weightKg" DOUBLE PRECISION,
    "intakeOperationId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PointOperation" (
    "id" SERIAL NOT NULL,
    "pointId" INTEGER NOT NULL,
    "type" "PointOpType" NOT NULL,
    "performedById" INTEGER NOT NULL,
    "counterpartId" INTEGER,
    "requestId" TEXT NOT NULL,
    "comment" VARCHAR(300),
    "pointsDelta" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointOperation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PointOperationLine" (
    "id" SERIAL NOT NULL,
    "operationId" INTEGER NOT NULL,
    "inventoryItemId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "PointOperationLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shift" (
    "id" SERIAL NOT NULL,
    "pointId" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "tasks" VARCHAR(500) NOT NULL,
    "status" "ShiftStatus" NOT NULL DEFAULT 'planned',
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftSignup" (
    "id" SERIAL NOT NULL,
    "shiftId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" "SignupStatus" NOT NULL DEFAULT 'registered',
    "hoursCredited" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftSignup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_PointCategories" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);

-- CreateIndex
CREATE INDEX "Point_status_idx" ON "Point"("status");

-- CreateIndex
CREATE INDEX "PointStaff_userId_idx" ON "PointStaff"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PointStaff_pointId_userId_key" ON "PointStaff"("pointId", "userId");

-- CreateIndex
CREATE INDEX "InventoryItem_pointId_quantity_idx" ON "InventoryItem"("pointId", "quantity");

-- CreateIndex
CREATE UNIQUE INDEX "PointOperation_requestId_key" ON "PointOperation"("requestId");

-- CreateIndex
CREATE INDEX "PointOperation_pointId_createdAt_idx" ON "PointOperation"("pointId", "createdAt");

-- CreateIndex
CREATE INDEX "PointOperationLine_operationId_idx" ON "PointOperationLine"("operationId");

-- CreateIndex
CREATE INDEX "PointOperationLine_inventoryItemId_idx" ON "PointOperationLine"("inventoryItemId");

-- CreateIndex
CREATE INDEX "Shift_pointId_startsAt_idx" ON "Shift"("pointId", "startsAt");

-- CreateIndex
CREATE INDEX "Shift_startsAt_idx" ON "Shift"("startsAt");

-- CreateIndex
CREATE INDEX "ShiftSignup_userId_idx" ON "ShiftSignup"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftSignup_shiftId_userId_key" ON "ShiftSignup"("shiftId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "_PointCategories_AB_unique" ON "_PointCategories"("A", "B");

-- CreateIndex
CREATE INDEX "_PointCategories_B_index" ON "_PointCategories"("B");

-- AddForeignKey
ALTER TABLE "PointsEntry" ADD CONSTRAINT "PointsEntry_pointOperationId_fkey" FOREIGN KEY ("pointOperationId") REFERENCES "PointOperation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointStaff" ADD CONSTRAINT "PointStaff_pointId_fkey" FOREIGN KEY ("pointId") REFERENCES "Point"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointStaff" ADD CONSTRAINT "PointStaff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_pointId_fkey" FOREIGN KEY ("pointId") REFERENCES "Point"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_intakeOperationId_fkey" FOREIGN KEY ("intakeOperationId") REFERENCES "PointOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointOperation" ADD CONSTRAINT "PointOperation_pointId_fkey" FOREIGN KEY ("pointId") REFERENCES "Point"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointOperation" ADD CONSTRAINT "PointOperation_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointOperation" ADD CONSTRAINT "PointOperation_counterpartId_fkey" FOREIGN KEY ("counterpartId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointOperationLine" ADD CONSTRAINT "PointOperationLine_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "PointOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointOperationLine" ADD CONSTRAINT "PointOperationLine_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_pointId_fkey" FOREIGN KEY ("pointId") REFERENCES "Point"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSignup" ADD CONSTRAINT "ShiftSignup_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSignup" ADD CONSTRAINT "ShiftSignup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PointCategories" ADD CONSTRAINT "_PointCategories_A_fkey" FOREIGN KEY ("A") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PointCategories" ADD CONSTRAINT "_PointCategories_B_fkey" FOREIGN KEY ("B") REFERENCES "Point"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Координаты пункта
ALTER TABLE "Point" ADD CONSTRAINT "point_lat_range" CHECK ("lat" BETWEEN -90 AND 90);
ALTER TABLE "Point" ADD CONSTRAINT "point_lng_range" CHECK ("lng" BETWEEN -180 AND 180);
ALTER TABLE "Point" ADD CONSTRAINT "point_issue_cost_non_negative" CHECK ("issueCostPoints" >= 0);

-- Остаток на складе не может стать отрицательным или больше принятого (выдача и списание атомарны)
ALTER TABLE "InventoryItem" ADD CONSTRAINT "inventory_quantity_range" CHECK ("quantity" >= 0 AND "quantity" <= "initialQuantity");
ALTER TABLE "InventoryItem" ADD CONSTRAINT "inventory_initial_positive" CHECK ("initialQuantity" >= 1);
ALTER TABLE "InventoryItem" ADD CONSTRAINT "inventory_weight_positive" CHECK ("weightKg" IS NULL OR "weightKg" > 0);
ALTER TABLE "PointOperationLine" ADD CONSTRAINT "operation_line_positive" CHECK ("quantity" >= 1);

-- Смена: есть места и время окончания позже начала
ALTER TABLE "Shift" ADD CONSTRAINT "shift_capacity_positive" CHECK ("capacity" >= 1);
ALTER TABLE "Shift" ADD CONSTRAINT "shift_time_order" CHECK ("endsAt" > "startsAt");
