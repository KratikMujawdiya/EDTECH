const bcrypt = require("bcryptjs")
const User = require("../models/User")
const OTP = require("../models/OTP")
const jwt = require("jsonwebtoken")
const otpGenerator = require("otp-generator")
const mailSender = require("../utils/mailSender")
const { passwordUpdated } = require("../mail/templates/passwordUpdate")
const Profile = require("../models/Profile")
require("dotenv").config()

//1.signup 2.login 3.sendOtp 4.changePassword

// Signup Controller for Registering USers

exports.signup = async (req, res) => {
  try {
            //step-1:Data fetch from request ki body (Destructure fields from the request body)
            const {
            firstName,
            lastName,
            email,
            contactNumber,
            password,
            confirmPassword,
            accountType,
            otp,
            } = req.body

            //step-2:Check if All Details are there or not(validate karlo)
            if (
            !firstName ||
            !lastName ||
            !email ||
            !password ||
            !confirmPassword ||
            !otp
            ) {
            return res.status(403).send({//send ki jagah json likha hai sir ne (video:35:00)
                success: false,
                message: "All Fields are required",
            })
            }

            //step-3:Check if password and confirm password match
            if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message:
                "Password and Confirm Password do not match. Please try again.",
            })
            }

            //step-4:Check if user already exists
            const existingUser = await User.findOne({ email })
            if (existingUser) {
            return res.status(400).json({
                success: false,
                message: "User already exists or registered. Please sign in to continue.",
            })
            }

            //step-5:Find the most recent OTP for the email
            const response = await OTP.find({ email }).sort({ createdAt: -1 }).limit(1);
            console.log("Response hai bhai",response)

            //step-6:Validate OTP
            if (response.length === 0) {
                // OTP not found for the email
                return res.status(400).json({
                    success: false,
                    message: "The OTP is not valid",
                })
            } else if (otp !== response[0].otp) {
                // Invalid OTP
                return res.status(400).json({
                success: false,
                message: "The OTP is not valid",
            })
            }

            //step-7:Hash the password
            const hashedPassword = await bcrypt.hash(password, 10)

            //step-8:Create the user(entry create in DB)
            let approved = ""
            approved === "Instructor" ? (approved = false) : (approved = true)

           
           // Create the Additional Profile For User
            const profileDetails = await Profile.create({
            gender: null,
            dateOfBirth: null,
            about: null,
            contactNumber: null,
            })

            console.log("Yha tak aayega hai bhaisab");

            //entry create in DB(pehle ye aayega uske bad uper vala additional details vala aayega)
            const user = await User.create({
            firstName,
            lastName,
            email,
            contactNumber,
            password: hashedPassword,
            accountType: accountType,
            approved: approved,
            additionalDetails: profileDetails._id,
            image: `https://api.dicebear.com/5.x/initials/svg?seed=${firstName} ${lastName}`,
            //ye api dicebear.com se li hai isse firstname and lastname se image create hoti hai jisme firstname ka pehla and lastname ka pehla akshar lekar imaga create 
            })

            //return response 
            return res.status(200).json({
            success: true,
            user,
            message: "User registered successfully",
            })
        } catch (error) {
            console.error(error)
            return res.status(500).json({
            success: false,
            message: "User cannot be registered. Please try again.",
            })
        }
}

// Login controller for authenticating users
exports.login = async (req, res) => {
    try {
                // Get email and password from request body
                const { email, password } = req.body

                // Check if email or password is missing
                if (!email || !password) {
                    // Return 400 Bad Request status code with error message
                    return res.status(400).json({
                        success: false,
                        message: `Please Fill up All the Required Fields`,
                    })
                }

                //check user exist or not (Find user with provided email)
                const user = await User.findOne({ email }).populate("additionalDetails")

                // If user not found with provided email
                if (!user) {
                    // Return 401 Unauthorized status code with error message
                    return res.status(401).json({
                        success: false,
                        message: `User is not Registered with Us Please SignUp to Continue`,
                    })
                }

                // Generate JWT token and Compare Password
                if (await bcrypt.compare(password, user.password)) {
                    const payload={ 
                        email: user.email,
                        id: user._id,
                        // role: user.role
                        accountType: user.accountType,
                    } ;
                    const token = jwt.sign(payload, process.env.JWT_SECRET, {
                        expiresIn: "2h",
                    });

                    // Save token to user document in database
                    user.token = token;//nhi chale to token ke bad .toObject() likh dena and dot ko mat bhulna 
                    user.password = undefined

                    // Set cookie for token and return success response
                    const options = {
                        expires: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),//3 din bad cookie expire hogi
                        httpOnly: true,
                    }
                    res.cookie("token", token, options).status(200).json({
                        success: true,
                        token,
                        user,
                        message: `Logged in successfully`,
                    })

                } else {
                    return res.status(401).json({
                        success: false,
                        message: `Password is incorrect`,
                    })
                }
            } catch (error) {
                console.error(error)
                // Return 500 Internal Server Error status code with error message
                return res.status(500).json({
                success: false,
                message: `Login Failure, Please Try Again`,
                })
            }
}
// Send OTP For Email Verification
exports.sendotp = async (req, res) => {
  try {
            const { email } = req.body;

            // Check if user is already present
            // Find user with provided email
            const checkUserPresent = await User.findOne({ email });
            // to be used in case of signup

            // If user found with provided email
            if (checkUserPresent) {
                    // Return 401 Unauthorized status code with error message
                    return res.status(401).json({
                        success: false,
                        message: `User is Already Registered`,
                    })
            }
            //otp generate 
            var otp = otpGenerator.generate(6, {
                upperCaseAlphabets: false,
                lowerCaseAlphabets: false,
                specialChars: false,
            })
              
            //Make sure Otp has come should be unique
            let result = await OTP.findOne({ otp: otp });
            console.log("Result is Generate OTP Func");
            console.log("OTP", otp);
            console.log("Result", result);
            //Jab tak otp generate karte rhenge tab tak koi new otp nhi mil jati
                while (result) {
                otp = otpGenerator.generate(6, {
                    upperCaseAlphabets: false,
                    lowerCaseAlphabets: false,
                    specialChars: false,
                })
                result = await OTP.findOne({ otp: otp });
            }

            //insert entry into DB
            const otpPayload = { email, otp };
            //create an entry for OTP in DB
            const otpBody = await OTP.create(otpPayload)
            console.log("OTP Body", otpBody)

            //return successful response 
            res.status(200).json({
            success: true,
            message: `OTP Sent Successfully`,
            otp,
            })
    }  catch (error) {
            console.log(error.message)
            return res.status(500).json({ success: false, error: error.message })
    }
}

// Controller for Changing Password
exports.changePassword = async (req, res) => {
  try {
    // Get user data from req.user
    const userDetails = await User.findById(req.user.id)

    // Get old password, new password, and confirm new password from req.body
    const { oldPassword, newPassword } = req.body

    // Validate old password
    const isPasswordMatch = await bcrypt.compare(
      oldPassword,
      userDetails.password
    )
    if (!isPasswordMatch) {
      // If old password does not match, return a 401 (Unauthorized) error
      return res
        .status(401)
        .json({ success: false, message: "The password is incorrect" })
    }

    // Update password
    const encryptedPassword = await bcrypt.hash(newPassword, 10)
    const updatedUserDetails = await User.findByIdAndUpdate(
      req.user.id,
      { password: encryptedPassword },
      { new: true }
    )

    // Send notification email
    try {
      const emailResponse = await mailSender(
        updatedUserDetails.email,
        "Password for your account has been updated",
        passwordUpdated(
          updatedUserDetails.email,
          `Password updated successfully for ${updatedUserDetails.firstName} ${updatedUserDetails.lastName}`
        )
      )
      console.log("Email sent successfully:", emailResponse.response)
    } catch (error) {
      // If there's an error sending the email, log the error and return a 500 (Internal Server Error) error
      console.error("Error occurred while sending email:", error)
      return res.status(500).json({
        success: false,
        message: "Error occurred while sending email",
        error: error.message,
      })
    }

    // Return success response
    return res
      .status(200)
      .json({ success: true, message: "Password updated successfully" })
  } catch (error) {
    // If there's an error updating the password, log the error and return a 500 (Internal Server Error) error
    console.error("Error occurred while updating password:", error)
    return res.status(500).json({
      success: false,
      message: "Error occurred while updating password",
      error: error.message,
    })
  }
}