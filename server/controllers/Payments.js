const { instance } = require("../config/razorpay")//config me create kiya hai instance 
const Course = require("../models/Course")
const crypto = require("crypto")//ise install karne ki need nhi hai ye nodejs me prebuilt aata hai
const User = require("../models/User")
const mailSender = require("../utils/mailSender")
const mongoose = require("mongoose")
const {courseEnrollmentEmail} = require("../mail/templates/courseEnrollmentEmail")
// const { paymentSuccessEmail } = require("../mail/templates/paymentSuccessEmail")
// const CourseProgress = require("../models/CourseProgress")

// Capture the payment and initiate the Razorpay order
exports.capturePayment = async (req, res) => {
  //get courseID and userID
  //const { courses } = req.body

  //1.get courseID and userID
  const { course_id } = req.body//courseID se course ki sari details nikal lunga me
  const userId = req.user.id//auth vale middleware me request ke andar apne payload ko append kiya tha jisme usrID hai

  //2.validation(before courses.length===0)
  if (!course_id) {
        return res.json({ 
            success: false,
            message: "Please Provide Valid Course ID",
        })
  }

 // let total_amount = 0

//   for (const course_id of courses) {

   //3.valid courseDetails 
    let course;
    try {
            // Find the course by its ID
            course = await Course.findById(course_id)

            // If the course is not found, return an error
            if (!course) {
                return res.json({
                    success: false,
                    message: "Could not find the Course"
                });
            }

            // Check if the user is already enrolled in the course
            const uid = new mongoose.Types.ObjectId(userId)//userId jo ki string type me thi usko object id me badla//------------>ObjectId tha------------------>CHECK
           //userId aapke course model ke andar as a objectid exist kar rhi hai that'way mujhe use convert karna pda 
            if (course.studentsEnrolled.includes(uid)) {//pehle se studentsEnrolled hai
                return res.status(200).json({ 
                    success: false,
                    message: "Student is already Enrolled"
                })
            }

            // Add the price of the course to the total amount
            //total_amount += course.price 
    } catch (error) {
        console.log(error)
        return res.status(500).json({
            success: false,
            message: error.message
        })
    }

  //Order create 
  const amount=course.price;
  const currency="INR";
  const options = {
    // amount: total_amount * 100,
    amount: amount * 100,
    // currency: "INR",
    currency,
    receipt: Math.random(Date.now()).toString(),
    //additional data apni man marji se 
    notes:{
        courseId:course_id,
        userId,
    }
  }

  try {
    // Initiate the payment using Razorpay
    const paymentResponse = await instance.orders.create(options);
    console.log(paymentResponse);
    return res.status(200).json({
      success: true,
    //   data: paymentResponse,
      courseName: course.courseName,
      courseDescription:course.courseDescription,
      thumbnail: course.thumbnail,
      orderId:paymentResponse.id,
      currency:paymentResponse.currency,
      amount:paymentResponse.amount,
    });
  } catch (error) { 
    console.log(error)
    res.status(500).json({ 
        success: false,
        message: "Could not initiate order."
     })
  }
};

exports.verifySignature=async(req,res)=>{
    const webhookSecret="12345678";

    const signature=req.headers["x-razorpay-signature"];

    //Hmac=Hashed based message authentication code(iske liye 1.Hashing algo 2.Secrete key) 
    //SHA=Secure Hashing algorithm or hashing function hai jiske dwara data ko ecrypted format me change kar sakte hai

    const shasum=crypto.createHmac("sha256", webhookSecret);
    shasum.update(JSON.stringify(req.body));
    //jab bhi aap hashing algo ko run karte ho kisi text(input) ke uper jo output aata hai usko bhut sare ke cases ke andar  ek special term se darshate hai us term ko hum kahte hai "digest" jo ki generally hexadecimal format ke andar hota hai
    const digest=shasum.digest("hex");

    //userId notes me pas ki thi taki vha se ise pale
    if(signature === digest){
        console.log("Payment is authorized");
        const {courseId, userId}=req.body.payload.payment.entity.notes;
        try{
            //fulfil the action
            //find the course and enroll the student in it
            const enrolledCourse=await Course.findOneAndUpdate(
                {_id:courseId},
                {$push:{studentsEnrolled:userId}},
                {new:true},
            );
            if(!enrolledCourse){
                return res.status(500).json({
                    success:false,
                    message:'Course not Found',
                })
            }
            console.log(enrolledCourse);

            //find the student and add the course to their list enrolled courses me 
            const enrolledStudent=await User.findOneAndReplace(
                {_id:userId},
                {$push:{courses:courseId}},
                {new:true},
            );
            console.log(enrolledStudent);

            //mail send kardo confirmation wala
            const emailResponse=await mailSender(
                enrolledCourse.email,
                "Congratulations from CodeHelp",
                "Congratulations, you are onboarded into new CodeHep Course",
            );
        }catch(error){
           console.log(error);
           return res.status(500).json({
              success:false,
              message:error.message,
           })  
        }
    }
    else{
            return res.status(400).json({ 
                success: false,
                message: "Invalid request"
            })
        }
    
}

// verify the payment
// exports.verifyPayment = async (req, res) => {
//   const razorpay_order_id = req.body?.razorpay_order_id
//   const razorpay_payment_id = req.body?.razorpay_payment_id
//   const razorpay_signature = req.body?.razorpay_signature
//   const courses = req.body?.courses

//   const userId = req.user.id

//   if (
//     !razorpay_order_id ||
//     !razorpay_payment_id ||
//     !razorpay_signature ||
//     !courses ||
//     !userId
//   ) {
//     return res.status(200).json({ success: false, message: "Payment Failed" })
//   }

//   let body = razorpay_order_id + "|" + razorpay_payment_id

//   const expectedSignature = crypto
//     .createHmac("sha256", process.env.RAZORPAY_SECRET)
//     .update(body.toString())
//     .digest("hex")

//   if (expectedSignature === razorpay_signature) {
//     await enrollStudents(courses, userId, res)
//     return res.status(200).json({ success: true, message: "Payment Verified" })
//   }

//   return res.status(200).json({ success: false, message: "Payment Failed" })
// }

// Send Payment Success Email
// exports.sendPaymentSuccessEmail = async (req, res) => {
//   const { orderId, paymentId, amount } = req.body

//   const userId = req.user.id

//   if (!orderId || !paymentId || !amount || !userId) {
//     return res
//       .status(400)
//       .json({ success: false, message: "Please provide all the details" })
//   }

//   try {
//     const enrolledStudent = await User.findById(userId)

//     await mailSender(
//       enrolledStudent.email,
//       `Payment Received`,
//       paymentSuccessEmail(
//         `${enrolledStudent.firstName} ${enrolledStudent.lastName}`,
//         amount / 100,
//         orderId,
//         paymentId
//       )
//     )
//   } catch (error) {
//     console.log("error in sending mail", error)
//     return res
//       .status(400)
//       .json({ success: false, message: "Could not send email" })
//   }
// }

// // enroll the student in the courses
// const enrollStudents = async (courses, userId, res) => {
//   if (!courses || !userId) {
//     return res
//       .status(400)
//       .json({ success: false, message: "Please Provide Course ID and User ID" })
//   }

//   for (const courseId of courses) {
//     try {
//       // Find the course and enroll the student in it
//       const enrolledCourse = await Course.findOneAndUpdate(
//         { _id: courseId },
//         { $push: { studentsEnroled: userId } },
//         { new: true }
//       )

//       if (!enrolledCourse) {
//         return res
//           .status(500)
//           .json({ success: false, error: "Course not found" })
//       }
//       console.log("Updated course: ", enrolledCourse)

//       const courseProgress = await CourseProgress.create({
//         courseID: courseId,
//         userId: userId,
//         completedVideos: [],
//       })
//       // Find the student and add the course to their list of enrolled courses
//       const enrolledStudent = await User.findByIdAndUpdate(
//         userId,
//         {
//           $push: {
//             courses: courseId,
//             courseProgress: courseProgress._id,
//           },
//         },
//         { new: true }
//       )

//       console.log("Enrolled student: ", enrolledStudent)
//       // Send an email notification to the enrolled student
//       const emailResponse = await mailSender(
//         enrolledStudent.email,
//         `Successfully Enrolled into ${enrolledCourse.courseName}`,
//         courseEnrollmentEmail(
//           enrolledCourse.courseName,
//           `${enrolledStudent.firstName} ${enrolledStudent.lastName}`
//         )
//       )

//       console.log("Email sent successfully: ", emailResponse.response)
//     } catch (error) {
//       console.log(error)
//       return res.status(400).json({ success: false, error: error.message })
//     }
//   }
// }