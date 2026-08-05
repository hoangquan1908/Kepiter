import prisma from "../utils/prisma";
import { uploadBuffer, deleteImage } from "../utils/cloudinary";

export class InvoiceService {
  /**
   * Upload invoice image to Cloudinary and create invoice record
   */
  static async uploadImage(userId: string, file: Express.Multer.File) {
    // Upload to Cloudinary
    const uploadResult = await uploadBuffer(file.buffer);

    // Create invoice record
    const invoice = await prisma.invoice.create({
      data: {
        userId,
        imageUrl: uploadResult.secure_url,
        cloudinaryId: uploadResult.public_id,
        status: "PENDING",
      },
    });

    return invoice;
  }

  /**
   * Create invoice from text (no image)
   */
  static async createFromText(userId: string, rawText: string) {
    const invoice = await prisma.invoice.create({
      data: {
        userId,
        rawText,
        status: "PENDING",
      },
    });

    return invoice;
  }

  /**
   * Update invoice after AI processing
   */
  static async updateParsedData(
    invoiceId: string,
    data: {
      parsedData: any;
      status: "PARSED" | "FAILED";
      transactionId?: string;
      rawText?: string;
    }
  ) {
    const invoice = await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        parsedData: data.parsedData,
        status: data.status,
        transactionId: data.transactionId,
        rawText: data.rawText,
      },
      include: {
        transaction: {
          include: {
            category: {
              select: { id: true, name: true, icon: true, color: true },
            },
          },
        },
      },
    });

    return invoice;
  }

  /**
   * Get all invoices for a user
   */
  static async findAll(
    userId: string,
    options: { page?: number; limit?: number; status?: string } = {}
  ) {
    const page = options.page || 1;
    const limit = options.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (options.status) {
      where.status = options.status;
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: {
          transaction: {
            include: {
              category: {
                select: { id: true, name: true, icon: true, color: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    return { invoices, total, page, limit };
  }

  /**
   * Get single invoice
   */
  static async findById(userId: string, id: string) {
    const invoice = await prisma.invoice.findFirst({
      where: { id, userId },
      include: {
        transaction: {
          include: {
            category: {
              select: { id: true, name: true, icon: true, color: true },
            },
          },
        },
      },
    });

    if (!invoice) {
      throw new Error("Invoice not found");
    }

    return invoice;
  }

  /**
   * Delete invoice and its Cloudinary image
   */
  static async delete(userId: string, id: string) {
    const invoice = await prisma.invoice.findFirst({
      where: { id, userId },
    });

    if (!invoice) {
      throw new Error("Invoice not found");
    }

    // Delete from Cloudinary if there's an image
    if (invoice.cloudinaryId) {
      try {
        await deleteImage(invoice.cloudinaryId);
      } catch (error) {
        console.error("Failed to delete image from Cloudinary:", error);
      }
    }

    await prisma.invoice.delete({ where: { id } });

    return { deleted: true };
  }
}
