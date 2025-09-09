const User = require("../models/User");
const mailSender = require("../utils/mailSender");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

exports.resetPasswordToken = async (req, res) => {
	try {
        //step-1:get email from req ki body 
		const email = req.body.email;

        //check user for this email
		const user = await User.findOne({ email: email });

        //email validation
		if (!user) {
			return res.json({
				success: false,
				message: `This Email: ${email} is not Registered With Us Enter a Valid Email `,
			});
		}

        //generate token
		// const token = crypto.randomBytes(20).toString("hex");
		const token = crypto.randomUUID();

		const updatedDetails = await User.findOneAndUpdate(
			{ email: email },
			{
				token: token,
				resetPasswordExpires: Date.now() + 5*60*1000,
			},
			{ new: true }//isse updated document return hota hai response me 
		);
		console.log("DETAILS", updatedDetails);

        /* har kisi user ke liye different token bnega and different token ke adhar pe different token khulega aur different link 
         se vo us particular user ka password  change kar payega */
		const url = `http://localhost:3000/update-password/${token}`;

        //send email containing the url
		await mailSender(
			email,
			"Password Reset Link",
			`Password Reset Link: ${url}`
		);

		res.json({
			success: true,
			message:
				"Email Sent Successfully, Please Check Your Email and change pwd",
		});
	} catch (error) {
        console.log(error);
		return res.json({
			error: error.message,
			success: false,
			message: `Some went wrong while sending reset pwd mail`,
		});
	}
};

exports.resetPassword = async (req, res) => {
	try {
        //step-1:data fetch
		const { password, confirmPassword, token } = req.body;//ye token body me frontend se aaya 

        //step-2:validation
		if (confirmPassword !== password) {
			return res.json({
				success: false,
				message: "Password and Confirm Password Does not Match",
			});
		}

        //step-3:get userdetails from DB using token
		const userDetails = await User.findOne({ token: token });
		if (!userDetails) {
			return res.json({
				success: false,
				message: "Token is Invalid",
			});
		}

        //step-4:token time check
		if (!(userDetails.resetPasswordExpires > Date.now())) {
			return res.status(403).json({
				success: false,
				message: `Token is Expired, Please Regenerate Your Token`,
			});
		}

        //step-5:hash password
		const encryptedPassword = await bcrypt.hash(password, 10);

        //step-6:Update password
		await User.findOneAndUpdate(
			{ token: token },
			{ password: encryptedPassword },
			{ new: true }
		);

        //step-7:return response 
		res.json({
			success: true,
			message: `Password Reset Successfully`,
		});
	} catch (error) {
		return res.json({
			error: error.message,
			success: false,
			message: `Some Error in Updating the Password`,
		});
	}
};