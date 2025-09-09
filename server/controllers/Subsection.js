// Import necessary modules
const Section = require("../models/Section")//kyoki section ke andar id insert karuga subsection ki 
const SubSection = require("../models/SubSection")
const { uploadImageToCloudinary } = require("../utils/imageUploader")

// Create a new sub-section for a given section
exports.createSubSection = async (req, res) => {
   try {
            //step-1:fetch data from req ki body
            const { sectionId, title, timeDuration, description } = req.body//(course ke andar section hai) Agr section hai to sectionID hai and tabhi to subsection bna payenge

            //step-2:extract file/video
            const video = req.files.video

            //step-3:validation
            if (!sectionId || !title || !timeDuration || !description || !video) {
                return res.status(404).json({
                    success: false,
                    message: "All Fields are Required"
                })
            }
            console.log(video)

            //step-4:Upload the video file to Cloudinary(Taki video ka URL apn save kar paye yha pe)
            const uploadDetails = await uploadImageToCloudinary( video, process.env.FOLDER_NAME );
            console.log(uploadDetails)

            //step-5:Create a new sub-section with the necessary information
            const SubSectionDetails = await SubSection.create({
                title: title,
                timeDuration: `${uploadDetails.duration}`,//ki jagah timeduration by love babbar
                description: description,
                videoUrl: uploadDetails.secure_url,
            })

            // Update the corresponding section with the newly created sub-section
            const updatedSection = await Section.findByIdAndUpdate(
                { _id: sectionId },//isse section nikal liya
                { $push: { subSection: SubSectionDetails._id } },//Aur section me push kar diya
                { new: true }//taki updated data mile
            ).populate("subSection")

            // Return the updated section in the response
            return res.status(200).json({ 
                success: true,
                data: updatedSection,
            });
        } catch (error) {
            // Handle any errors that may occur during the process
            console.error("Error creating new sub-section:", error)
            return res.status(500).json({
                success: false,
                message: "Internal server error",
                error: error.message,
            })
        }
}

exports.updateSubSection = async (req, res) => {
  try {
    const { sectionId, subSectionId, title, description } = req.body
    const subSection = await SubSection.findById(subSectionId)

    if (!subSection) {
      return res.status(404).json({
        success: false,
        message: "SubSection not found",
      })
    }

    if (title !== undefined) {
      subSection.title = title
    }

    if (description !== undefined) {
      subSection.description = description
    }
    if (req.files && req.files.video !== undefined) {
      const video = req.files.video
      const uploadDetails = await uploadImageToCloudinary(
        video,
        process.env.FOLDER_NAME
      )
      subSection.videoUrl = uploadDetails.secure_url
      subSection.timeDuration = `${uploadDetails.duration}`
    }

    await subSection.save()

    // find updated section and return it
    const updatedSection = await Section.findById(sectionId).populate(
      "subSection"
    )

    console.log("updated section", updatedSection)

    return res.json({
      success: true,
      message: "Section updated successfully",
      data: updatedSection,
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      success: false,
      message: "An error occurred while updating the section",
    }) 
  }
}

exports.deleteSubSection = async (req, res) => {
  try {
    const { subSectionId, sectionId } = req.body
    await Section.findByIdAndUpdate(
      { _id: sectionId },
      {
        $pull: {
          subSection: subSectionId,
        },
      }
    )
    const subSection = await SubSection.findByIdAndDelete({ _id: subSectionId })

    if (!subSection) {
      return res
        .status(404)
        .json({ success: false, message: "SubSection not found" })
    }

    // find updated section and return it
    const updatedSection = await Section.findById(sectionId).populate(
      "subSection"
    )

    return res.json({
      success: true,
      message: "SubSection deleted successfully",
      data: updatedSection,
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      success: false,
      message: "An error occurred while deleting the SubSection",
    })
  }
}