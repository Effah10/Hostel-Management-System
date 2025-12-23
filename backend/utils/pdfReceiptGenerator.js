import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Generate a modern, professional PDF receipt for a booking
 * @param {Object} receiptData - Receipt data object
 * @param {string} receiptData.studentName - Student's full name
 * @param {string} receiptData.studentEmail - Student's email
 * @param {string} receiptData.studentPhone - Student's phone number
 * @param {string} receiptData.hostelName - Hostel name
 * @param {string} receiptData.roomNumber - Room number
 * @param {string} receiptData.roomType - Room type (e.g., "Single", "Double")
 * @param {string} receiptData.bookingReference - Unique booking reference code
 * @param {number} receiptData.amountPaid - Total amount paid
 * @param {string} receiptData.transactionId - Payment transaction ID
 * @param {string} receiptData.paymentMethod - Payment method (Paystack, Bank Transfer, etc.)
 * @param {Date} receiptData.approvalDate - Date when booking was approved
 * @param {string} receiptData.managerName - Manager's name who approved
 * @param {string} receiptData.managerPhone - Manager's phone number
 * @param {string} receiptData.hostelAddress - Hostel address (optional)
 * @param {Date} receiptData.checkInDate - Check-in date
 * @param {Date} receiptData.checkOutDate - Check-out date
 * @param {string} receiptData.bookingId - Booking ID for QR code verification
 * @param {string} receiptData.hostelLogoUrl - URL to hostel logo image (optional)
 * @param {string} receiptData.managerSignatureUrl - URL to manager signature image (optional)
 * @param {string} receiptData.verificationUrl - Base URL for receipt verification
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateBookingReceipt = async (receiptData) => {
  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 40, bottom: 60, left: 40, right: 40 },
        info: {
          Title: 'Hostel Booking Receipt',
          Author: 'HostelHub System',
          Subject: `Booking Receipt - ${receiptData.bookingReference}`,
          Creator: 'HostelHub Booking System'
        }
      });

      const buffers = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(buffers);
        resolve(pdfBuffer);
      });
      doc.on('error', reject);

      // Design Colors
      const primaryColor = '#3b82f6'; // Blue
      const secondaryColor = '#8b5cf6'; // Purple
      const accentColor = '#10b981'; // Green
      const textColor = '#1f2937'; // Dark gray
      const lightText = '#6b7280'; // Medium gray
      const sectionBg = '#f7f7f7'; // Light gray background
      const borderColor = '#e5e7eb'; // Light border
      const watermarkColor = '#f3f4f6'; // Very light gray for watermark

      const pageWidth = 595;
      const pageHeight = 842;
      const margin = 40;
      const contentWidth = pageWidth - (margin * 2);

      // ========== WATERMARK ==========
      doc
        .fillColor(watermarkColor)
        .fontSize(120)
        .font('Helvetica-Bold')
        .text('HOSTELHUB', margin, pageHeight / 2 - 30, {
          width: contentWidth,
          align: 'center',
          opacity: 0.05
        });

      // ========== HEADER SECTION ==========
      let yPos = margin;

      // Hostel Logo (if available)
      if (receiptData.hostelLogoUrl) {
        try {
          // Try to load logo from file system or URL
          const logoPath = receiptData.hostelLogoUrl.startsWith('http')
            ? null
            : path.join(__dirname, '..', receiptData.hostelLogoUrl);
          
          if (logoPath && fs.existsSync(logoPath)) {
            doc.image(logoPath, margin, yPos, { width: 60, height: 60 });
            yPos += 70;
          }
        } catch (error) {
          console.log('Could not load hostel logo:', error.message);
        }
      }

      // Hostel Name
      doc
        .fillColor(primaryColor)
        .fontSize(32)
        .font('Helvetica-Bold')
        .text(receiptData.hostelName || 'HostelHub', margin, yPos, {
          width: contentWidth,
          align: 'center'
        });

      yPos += 35;

      // Hostel Address
      if (receiptData.hostelAddress) {
        doc
          .fillColor(lightText)
          .fontSize(10)
          .font('Helvetica')
          .text(receiptData.hostelAddress, margin, yPos, {
            width: contentWidth,
            align: 'center'
          });
        yPos += 15;
      }

      // Official Receipt Title
      doc
        .fillColor(secondaryColor)
        .fontSize(20)
        .font('Helvetica-Bold')
        .text('OFFICIAL BOOKING RECEIPT', margin, yPos, {
          width: contentWidth,
          align: 'center'
        });

      yPos += 30;

      // Header Divider
      doc
        .strokeColor(primaryColor)
        .lineWidth(3)
        .moveTo(margin, yPos)
        .lineTo(pageWidth - margin, yPos)
        .stroke();

      yPos += 25;

      // ========== QR CODE & BOOKING REFERENCE SECTION ==========
      const qrSize = 80;
      const qrX = pageWidth - margin - qrSize;
      const qrY = yPos;

      // Generate QR Code
      try {
        const verificationUrl = receiptData.verificationUrl || 
          `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-receipt/${receiptData.bookingId || receiptData.bookingReference}`;
        
        const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
          width: qrSize,
          margin: 1,
          color: {
            dark: '#1f2937',
            light: '#ffffff'
          }
        });

        // Convert data URL to buffer
        const qrBuffer = Buffer.from(qrCodeDataUrl.split(',')[1], 'base64');
        
        // Draw QR code background box
        doc
          .rect(qrX - 5, qrY - 5, qrSize + 10, qrSize + 30)
          .fillColor('#ffffff')
          .fill()
          .strokeColor(borderColor)
          .lineWidth(1)
          .stroke();

        // Add QR code image
        doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

        // QR Code label
        doc
          .fillColor(textColor)
          .fontSize(8)
          .font('Helvetica')
          .text('Scan to verify', qrX, qrY + qrSize + 2, {
            width: qrSize,
            align: 'center'
          });
      } catch (qrError) {
        console.error('QR code generation error:', qrError);
      }

      // Booking Reference Stamp (Left side)
      const refBoxWidth = 200;
      const refBoxHeight = 50;
      const refBoxX = margin;
      const refBoxY = yPos;

      // Stamp-style box for booking reference
      doc
        .roundedRect(refBoxX, refBoxY, refBoxWidth, refBoxHeight, 5)
        .fillColor(accentColor)
        .fill()
        .strokeColor(accentColor)
        .lineWidth(2)
        .stroke();

      doc
        .fillColor('#ffffff')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text('BOOKING REFERENCE', refBoxX + 10, refBoxY + 8);

      doc
        .fillColor('#ffffff')
        .fontSize(16)
        .font('Helvetica-Bold')
        .text(receiptData.bookingReference || 'N/A', refBoxX + 10, refBoxY + 22);

      yPos += refBoxHeight + 25;

      // ========== STUDENT DETAILS CARD ==========
      const cardPadding = 15;
      const cardSpacing = 20;

      // Card background
      doc
        .roundedRect(margin, yPos, contentWidth, 80, 8)
        .fillColor(sectionBg)
        .fill()
        .strokeColor(borderColor)
        .lineWidth(1)
        .stroke();

      // Section header
      doc
        .fillColor(primaryColor)
        .fontSize(14)
        .font('Helvetica-Bold')
        .text('STUDENT DETAILS', margin + cardPadding, yPos + 10);

      // Student info
      const studentInfoY = yPos + 30;
      doc
        .fillColor(textColor)
        .fontSize(11)
        .font('Helvetica')
        .text(`Name:`, margin + cardPadding, studentInfoY, { continued: false })
        .font('Helvetica-Bold')
        .text(receiptData.studentName, margin + cardPadding + 50, studentInfoY);

      doc
        .font('Helvetica')
        .fillColor(lightText)
        .fontSize(10)
        .text(`Email: ${receiptData.studentEmail}`, margin + cardPadding, studentInfoY + 15)
        .text(`Phone: ${receiptData.studentPhone || 'N/A'}`, margin + cardPadding, studentInfoY + 30);

      yPos += 80 + cardSpacing;

      // ========== BOOKING DETAILS CARD ==========
      doc
        .roundedRect(margin, yPos, contentWidth, 120, 8)
        .fillColor(sectionBg)
        .fill()
        .strokeColor(borderColor)
        .lineWidth(1)
        .stroke();

      doc
        .fillColor(primaryColor)
        .fontSize(14)
        .font('Helvetica-Bold')
        .text('BOOKING DETAILS', margin + cardPadding, yPos + 10);

      const bookingInfoY = yPos + 30;
      const bookingLeftCol = margin + cardPadding;
      const bookingRightCol = margin + cardPadding + 250;

      doc
        .fillColor(textColor)
        .fontSize(11)
        .font('Helvetica')
        .text(`Room Number:`, bookingLeftCol, bookingInfoY, { continued: false })
        .font('Helvetica-Bold')
        .text(receiptData.roomNumber, bookingLeftCol + 80, bookingInfoY)
        .font('Helvetica')
        .text(`Room Type:`, bookingRightCol, bookingInfoY, { continued: false })
        .font('Helvetica-Bold')
        .text(receiptData.roomType, bookingRightCol + 70, bookingInfoY);

      doc
        .font('Helvetica')
        .fillColor(lightText)
        .fontSize(10)
        .text(`Check-in: ${new Date(receiptData.checkInDate).toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}`, bookingLeftCol, bookingInfoY + 20)
        .text(`Check-out: ${new Date(receiptData.checkOutDate).toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}`, bookingRightCol, bookingInfoY + 20);

      yPos += 120 + cardSpacing;

      // ========== PAYMENT DETAILS CARD ==========
      doc
        .roundedRect(margin, yPos, contentWidth, 100, 8)
        .fillColor(sectionBg)
        .fill()
        .strokeColor(borderColor)
        .lineWidth(1)
        .stroke();

      doc
        .fillColor(primaryColor)
        .fontSize(14)
        .font('Helvetica-Bold')
        .text('PAYMENT DETAILS', margin + cardPadding, yPos + 10);

      const paymentInfoY = yPos + 30;
      const paymentLeftCol = margin + cardPadding;
      const paymentRightCol = margin + cardPadding + 250;

      // Amount Paid (highlighted)
      doc
        .fillColor(textColor)
        .fontSize(11)
        .font('Helvetica')
        .text(`Amount Paid:`, paymentLeftCol, paymentInfoY, { continued: false })
        .font('Helvetica-Bold')
        .fillColor(accentColor)
        .fontSize(14)
        .text(`GHS ${receiptData.amountPaid.toLocaleString('en-US', { 
          minimumFractionDigits: 2, 
          maximumFractionDigits: 2 
        })}`, paymentLeftCol + 80, paymentInfoY);

      doc
        .fillColor(textColor)
        .fontSize(11)
        .font('Helvetica')
        .text(`Payment Method:`, paymentLeftCol, paymentInfoY + 25, { continued: false })
        .font('Helvetica-Bold')
        .text(receiptData.paymentMethod || 'N/A', paymentLeftCol + 100, paymentInfoY + 25)
        .font('Helvetica')
        .fillColor(lightText)
        .fontSize(10)
        .text(`Transaction ID: ${receiptData.transactionId || 'N/A'}`, paymentRightCol, paymentInfoY + 25)
        .text(`Payment Date: ${new Date(receiptData.approvalDate).toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}`, paymentLeftCol, paymentInfoY + 45);

      yPos += 100 + cardSpacing;

      // ========== APPROVAL & SIGNATURE SECTION ==========
      doc
        .roundedRect(margin, yPos, contentWidth, 120, 8)
        .fillColor(sectionBg)
        .fill()
        .strokeColor(borderColor)
        .lineWidth(1)
        .stroke();

      doc
        .fillColor(primaryColor)
        .fontSize(14)
        .font('Helvetica-Bold')
        .text('APPROVAL DETAILS', margin + cardPadding, yPos + 10);

      const approvalInfoY = yPos + 30;
      const signatureX = pageWidth - margin - 150;
      const signatureY = approvalInfoY;

      // Manager Signature Image (if available)
      if (receiptData.managerSignatureUrl) {
        try {
          const signaturePath = receiptData.managerSignatureUrl.startsWith('http')
            ? null
            : path.join(__dirname, '..', receiptData.managerSignatureUrl);
          
          if (signaturePath && fs.existsSync(signaturePath)) {
            doc.image(signaturePath, signatureX, signatureY, { width: 120, height: 40 });
          }
        } catch (error) {
          console.log('Could not load manager signature:', error.message);
        }
      } else {
        // Placeholder for signature
        doc
          .rect(signatureX, signatureY, 120, 40)
          .fillColor('#ffffff')
          .fill()
          .strokeColor(borderColor)
          .lineWidth(1)
          .stroke();

        doc
          .fillColor(lightText)
          .fontSize(8)
          .font('Helvetica')
          .text('[ Manager Signature ]', signatureX, signatureY + 15, {
            width: 120,
            align: 'center'
          });
      }

      // Manager details (left side)
      doc
        .fillColor(textColor)
        .fontSize(11)
        .font('Helvetica')
        .text(`Approved By:`, margin + cardPadding, approvalInfoY, { continued: false })
        .font('Helvetica-Bold')
        .text(receiptData.managerName, margin + cardPadding + 80, approvalInfoY)
        .font('Helvetica')
        .fillColor(lightText)
        .fontSize(10)
        .text(`Contact: ${receiptData.managerPhone || 'N/A'}`, margin + cardPadding, approvalInfoY + 20)
        .text(`Approval Date: ${new Date(receiptData.approvalDate).toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}`, margin + cardPadding, approvalInfoY + 40);

      // Manager name under signature
      doc
        .fillColor(textColor)
        .fontSize(10)
        .font('Helvetica-Bold')
        .text(receiptData.managerName, signatureX, signatureY + 45, {
          width: 120,
          align: 'center'
        });

      doc
        .fillColor(lightText)
        .fontSize(9)
        .font('Helvetica')
        .text('Hostel Manager', signatureX, signatureY + 58, {
          width: 120,
          align: 'center'
        });

      yPos += 120 + cardSpacing;

      // ========== FOOTER SECTION ==========
      const footerY = pageHeight - 80;

      // Footer divider
      doc
        .strokeColor(borderColor)
        .lineWidth(1)
        .moveTo(margin, footerY)
        .lineTo(pageWidth - margin, footerY)
        .stroke();

      doc
        .fillColor(lightText)
        .fontSize(9)
        .font('Helvetica')
        .text('Issued by HostelHub Booking System', margin, footerY + 10, {
          width: contentWidth,
          align: 'center'
        })
        .text('Need help? Contact support at: support@hostelhub.com', margin, footerY + 25, {
          width: contentWidth,
          align: 'center'
        })
        .text('Receipt generated automatically — no manual signature required.', margin, footerY + 40, {
          width: contentWidth,
          align: 'center'
        });

      // Finalize PDF
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * Save PDF to file system
 * @param {Buffer} pdfBuffer - PDF buffer
 * @param {string} filename - Filename to save
 * @returns {Promise<string>} - File path
 */
export const saveReceiptToFile = async (pdfBuffer, filename) => {
  const receiptsDir = path.join(__dirname, '..', 'uploads', 'receipts');
  
  // Create receipts directory if it doesn't exist
  if (!fs.existsSync(receiptsDir)) {
    fs.mkdirSync(receiptsDir, { recursive: true });
  }

  const filePath = path.join(receiptsDir, filename);
  fs.writeFileSync(filePath, pdfBuffer);
  
  return filePath;
};
