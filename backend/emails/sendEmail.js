const config = require("../config");

// One function, three ways to deliver. The rest of the app never knows which.
const outbox = []; // what tests look at

const providers = {
  memory: async (msg) => outbox.push(msg),

  smtp: async (msg) => {
    const nodemailer = require("nodemailer");
    await nodemailer.createTransport(config.email.smtpUrl).sendMail(msg);
  },

  sendgrid: async (msg) => {
    const sgMail = require("@sendgrid/mail");
    sgMail.setApiKey(config.email.sendgridKey);
    await sgMail.send(msg);
  },
};

const sendEmail = (to, subject, text, html) =>
  providers[config.email.provider]({
    to,
    from: config.email.from,
    subject,
    text,
    html,
  });

module.exports = sendEmail;
module.exports.outbox = outbox;
