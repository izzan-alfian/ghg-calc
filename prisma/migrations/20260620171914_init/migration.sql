-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `emailVerified` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Project` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `companyName` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Project_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FiscalYear` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `year` INTEGER NOT NULL,
    `startDate` DATETIME(3) NULL,
    `endDate` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FiscalYear_projectId_idx`(`projectId`),
    UNIQUE INDEX `FiscalYear_projectId_year_key`(`projectId`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FiscalYearScopeSetting` (
    `id` VARCHAR(191) NOT NULL,
    `fiscalYearId` VARCHAR(191) NOT NULL,
    `scope` INTEGER NOT NULL,
    `gwpSetId` VARCHAR(191) NOT NULL,
    `scope2Method` VARCHAR(191) NULL,

    UNIQUE INDEX `FiscalYearScopeSetting_fiscalYearId_scope_key`(`fiscalYearId`, `scope`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Scope1Record` (
    `id` VARCHAR(191) NOT NULL,
    `fiscalYearId` VARCHAR(191) NOT NULL,
    `subcategory` VARCHAR(191) NOT NULL,
    `itemKey` VARCHAR(191) NOT NULL,
    `quantity` DECIMAL(20, 6) NOT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `notes` VARCHAR(191) NULL,
    `co2eKg` DECIMAL(24, 6) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Scope1Record_fiscalYearId_idx`(`fiscalYearId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Scope2Record` (
    `id` VARCHAR(191) NOT NULL,
    `fiscalYearId` VARCHAR(191) NOT NULL,
    `energyType` VARCHAR(191) NOT NULL,
    `method` VARCHAR(191) NOT NULL,
    `regionKey` VARCHAR(191) NULL,
    `supplierFactorCo2e` DECIMAL(20, 8) NULL,
    `quantity` DECIMAL(20, 6) NOT NULL,
    `unit` VARCHAR(191) NOT NULL DEFAULT 'kWh',
    `notes` VARCHAR(191) NULL,
    `co2eKg` DECIMAL(24, 6) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Scope2Record_fiscalYearId_idx`(`fiscalYearId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Scope3Record` (
    `id` VARCHAR(191) NOT NULL,
    `fiscalYearId` VARCHAR(191) NOT NULL,
    `category` INTEGER NOT NULL,
    `method` VARCHAR(191) NOT NULL,
    `itemKey` VARCHAR(191) NOT NULL,
    `quantity` DECIMAL(20, 6) NOT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `notes` VARCHAR(191) NULL,
    `co2eKg` DECIMAL(24, 6) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Scope3Record_fiscalYearId_idx`(`fiscalYearId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GwpSet` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `source` VARCHAR(191) NOT NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GwpValue` (
    `id` VARCHAR(191) NOT NULL,
    `gwpSetId` VARCHAR(191) NOT NULL,
    `gasCode` VARCHAR(191) NOT NULL,
    `gwpValue` DECIMAL(12, 4) NOT NULL,

    UNIQUE INDEX `GwpValue_gwpSetId_gasCode_key`(`gwpSetId`, `gasCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Gas` (
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Fuel` (
    `key` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `subcategory` VARCHAR(191) NOT NULL,
    `defaultUnit` VARCHAR(191) NOT NULL,
    `isRefrigerant` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FuelEmissionFactorDefault` (
    `fuelKey` VARCHAR(191) NOT NULL,
    `efCo2` DECIMAL(20, 8) NOT NULL,
    `efCh4` DECIMAL(20, 8) NOT NULL,
    `efN2o` DECIMAL(20, 8) NOT NULL,
    `source` VARCHAR(191) NULL,

    PRIMARY KEY (`fuelKey`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GridFactorDefault` (
    `key` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `efCo2e` DECIMAL(20, 8) NOT NULL,
    `source` VARCHAR(191) NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Scope3FactorDefault` (
    `key` VARCHAR(191) NOT NULL,
    `category` INTEGER NOT NULL,
    `method` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `efCo2e` DECIMAL(20, 8) NOT NULL,
    `source` VARCHAR(191) NULL,

    INDEX `Scope3FactorDefault_category_idx`(`category`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FuelEmissionFactorOverride` (
    `id` VARCHAR(191) NOT NULL,
    `fiscalYearId` VARCHAR(191) NOT NULL,
    `fuelKey` VARCHAR(191) NOT NULL,
    `efCo2` DECIMAL(20, 8) NOT NULL,
    `efCh4` DECIMAL(20, 8) NOT NULL,
    `efN2o` DECIMAL(20, 8) NOT NULL,

    UNIQUE INDEX `FuelEmissionFactorOverride_fiscalYearId_fuelKey_key`(`fiscalYearId`, `fuelKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GridFactorOverride` (
    `id` VARCHAR(191) NOT NULL,
    `fiscalYearId` VARCHAR(191) NOT NULL,
    `regionKey` VARCHAR(191) NOT NULL,
    `efCo2e` DECIMAL(20, 8) NOT NULL,

    UNIQUE INDEX `GridFactorOverride_fiscalYearId_regionKey_key`(`fiscalYearId`, `regionKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Scope3FactorOverride` (
    `id` VARCHAR(191) NOT NULL,
    `fiscalYearId` VARCHAR(191) NOT NULL,
    `itemKey` VARCHAR(191) NOT NULL,
    `efCo2e` DECIMAL(20, 8) NOT NULL,

    UNIQUE INDEX `Scope3FactorOverride_fiscalYearId_itemKey_key`(`fiscalYearId`, `itemKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FiscalYear` ADD CONSTRAINT `FiscalYear_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FiscalYearScopeSetting` ADD CONSTRAINT `FiscalYearScopeSetting_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FiscalYearScopeSetting` ADD CONSTRAINT `FiscalYearScopeSetting_gwpSetId_fkey` FOREIGN KEY (`gwpSetId`) REFERENCES `GwpSet`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Scope1Record` ADD CONSTRAINT `Scope1Record_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Scope2Record` ADD CONSTRAINT `Scope2Record_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Scope3Record` ADD CONSTRAINT `Scope3Record_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GwpSet` ADD CONSTRAINT `GwpSet_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GwpValue` ADD CONSTRAINT `GwpValue_gwpSetId_fkey` FOREIGN KEY (`gwpSetId`) REFERENCES `GwpSet`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FuelEmissionFactorDefault` ADD CONSTRAINT `FuelEmissionFactorDefault_fuelKey_fkey` FOREIGN KEY (`fuelKey`) REFERENCES `Fuel`(`key`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FuelEmissionFactorOverride` ADD CONSTRAINT `FuelEmissionFactorOverride_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GridFactorOverride` ADD CONSTRAINT `GridFactorOverride_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Scope3FactorOverride` ADD CONSTRAINT `Scope3FactorOverride_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
