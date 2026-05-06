import nodemailer from 'nodemailer';

// Create reusable transporter object using SMTP transport
const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail', // or any other email service
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

// Generate 6-digit OTP
export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send OTP email
export const sendOTPEmail = async (email, otp) => {
  try {
    const transporter = createTransporter();

    const mailOptions = {
      from: `"FitFaat" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'FitFaat - Email Verification OTP',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: 'Arial', sans-serif;
              background-color: #f4f4f4;
              margin: 0;
              padding: 0;
            }
            .container {
              max-width: 600px;
              margin: 40px auto;
              background-color: #ffffff;
              border-radius: 8px;
              overflow: hidden;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              padding: 30px;
              text-align: center;
              color: white;
            }
            .header h1 {
              margin: 0;
              font-size: 28px;
            }
            .content {
              padding: 40px 30px;
              text-align: center;
            }
            .otp-box {
              background-color: #f8f9fa;
              border: 2px dashed #667eea;
              border-radius: 8px;
              padding: 20px;
              margin: 30px 0;
              display: inline-block;
            }
            .otp {
              font-size: 36px;
              font-weight: bold;
              color: #667eea;
              letter-spacing: 8px;
              margin: 0;
            }
            .message {
              color: #666;
              font-size: 16px;
              line-height: 1.6;
              margin: 20px 0;
            }
            .warning {
              background-color: #fff3cd;
              border-left: 4px solid #ffc107;
              padding: 15px;
              margin: 20px 0;
              color: #856404;
              text-align: left;
              border-radius: 4px;
            }
            .footer {
              background-color: #f8f9fa;
              padding: 20px;
              text-align: center;
              color: #666;
              font-size: 14px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🏋️ FitFaat</h1>
              <p style="margin: 10px 0 0 0; font-size: 16px;">Email Verification</p>
            </div>
            <div class="content">
              <h2 style="color: #333; margin-top: 0;">Verify Your Email Address</h2>
              <p class="message">
                Thank you for signing up with FitFaat! To complete your registration, 
                please use the following One-Time Password (OTP):
              </p>
              <div class="otp-box">
                <p class="otp">${otp}</p>
              </div>
              <p class="message">
                Enter this code in the app to verify your email address and activate your account.
              </p>
              <div class="warning">
                <strong>⚠️ Important:</strong>
                <ul style="margin: 10px 0; padding-left: 20px;">
                  <li>This OTP is valid for <strong>10 minutes</strong></li>
                  <li>Do not share this code with anyone</li>
                  <li>If you didn't request this, please ignore this email</li>
                </ul>
              </div>
            </div>
            <div class="footer">
              <p style="margin: 0;">© 2025 FitFaat. All rights reserved.</p>
              <p style="margin: 10px 0 0 0;">Start your fitness journey today! 💪</p>
            </div>
          </div>
        </body>
        </html>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('OTP Email sent successfully:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending OTP email:', error);
    throw new Error('Failed to send OTP email');
  }
};

// Send OTP email for password reset
export const sendPasswordResetEmail = async (email, otp) => {
  try {
    const transporter = createTransporter();

    const mailOptions = {
      from: `"FitFaat" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'FitFaat - Password Reset Code',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: Arial, sans-serif;
              background-color: #f4f7fb;
              margin: 0;
              padding: 0;
            }
            .container {
              max-width: 600px;
              margin: 40px auto;
              background-color: #ffffff;
              border-radius: 12px;
              overflow: hidden;
              box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
            }
            .header {
              background: linear-gradient(135deg, #0891B2 0%, #10B981 100%);
              padding: 32px;
              text-align: center;
              color: #ffffff;
            }
            .content {
              padding: 36px 30px;
              text-align: center;
            }
            .otp-box {
              background-color: #F0F9FF;
              border: 2px dashed #0891B2;
              border-radius: 10px;
              padding: 18px 24px;
              margin: 26px 0;
              display: inline-block;
            }
            .otp {
              font-size: 34px;
              font-weight: bold;
              color: #0891B2;
              letter-spacing: 8px;
              margin: 0;
            }
            .message {
              color: #475569;
              font-size: 16px;
              line-height: 1.6;
              margin: 16px 0;
            }
            .warning {
              background-color: #fff7ed;
              border-left: 4px solid #F59E0B;
              color: #92400E;
              margin-top: 24px;
              padding: 14px 16px;
              text-align: left;
              border-radius: 6px;
            }
            .footer {
              background-color: #F8FAFC;
              color: #64748B;
              font-size: 13px;
              padding: 18px;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0; font-size: 28px;">FitFaat</h1>
              <p style="margin: 10px 0 0 0;">Password Reset</p>
            </div>
            <div class="content">
              <h2 style="color: #0F172A; margin-top: 0;">Reset Your Password</h2>
              <p class="message">
                Use this one-time code in the FitFaat app to reset your password.
              </p>
              <div class="otp-box">
                <p class="otp">${otp}</p>
              </div>
              <p class="message">
                This code expires in 10 minutes.
              </p>
              <div class="warning">
                If you did not request a password reset, you can safely ignore this email.
              </div>
            </div>
            <div class="footer">
              <p style="margin: 0;">FitFaat account security</p>
            </div>
          </div>
        </body>
        </html>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Password reset email sent successfully:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    throw new Error('Failed to send password reset email');
  }
};

// Send welcome email after successful verification
export const sendWelcomeEmail = async (email, username) => {
  try {
    const transporter = createTransporter();

    const mailOptions = {
      from: `"FitFaat" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Welcome to FitFaat! 🎉',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: 'Arial', sans-serif;
              background-color: #f4f4f4;
              margin: 0;
              padding: 0;
            }
            .container {
              max-width: 600px;
              margin: 40px auto;
              background-color: #ffffff;
              border-radius: 8px;
              overflow: hidden;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              padding: 40px 30px;
              text-align: center;
              color: white;
            }
            .content {
              padding: 40px 30px;
            }
            .button {
              display: inline-block;
              padding: 15px 30px;
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              text-decoration: none;
              border-radius: 5px;
              margin: 20px 0;
              font-weight: bold;
            }
            .footer {
              background-color: #f8f9fa;
              padding: 20px;
              text-align: center;
              color: #666;
              font-size: 14px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0; font-size: 32px;">🎉 Welcome to FitFaat!</h1>
            </div>
            <div class="content">
              <h2 style="color: #333;">Hi ${username}! 👋</h2>
              <p style="color: #666; font-size: 16px; line-height: 1.6;">
                Congratulations on successfully verifying your account! We're thrilled to have you join the FitFaat community.
              </p>
              <p style="color: #666; font-size: 16px; line-height: 1.6;">
                You're now ready to:
              </p>
              <ul style="color: #666; font-size: 16px; line-height: 1.8;">
                <li>📊 Track your daily nutrition and hydration</li>
                <li>💪 Follow personalized workout plans</li>
                <li>🥗 Access custom diet plans</li>
                <li>📈 Monitor your progress</li>
                <li>🏥 Connect with fitness professionals</li>
              </ul>
              <p style="color: #666; font-size: 16px; line-height: 1.6;">
                Let's start your fitness journey today!
              </p>
            </div>
            <div class="footer">
              <p style="margin: 0;">© 2025 FitFaat. All rights reserved.</p>
              <p style="margin: 10px 0 0 0;">Need help? Contact us anytime! 💪</p>
            </div>
          </div>
        </body>
        </html>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log('Welcome email sent successfully');
  } catch (error) {
    console.error('Error sending welcome email:', error);
    // Don't throw error for welcome email as it's not critical
  }
};
