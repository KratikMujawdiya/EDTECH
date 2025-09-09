const express = require("express")
const router = express.Router()
const { contactUsController } = require("../controllers/ContactUs")//--------------->mene kiya hai

router.post("/contact", contactUsController)//--------------->mene kiya hai

module.exports = router