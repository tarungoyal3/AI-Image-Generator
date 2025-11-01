import userModel from "../models/userModel.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import razorpay from "razorpay";
import transactionModel from "../models/transactionModel.js";



export const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) {
            return res.json({ success: false, message: 'All fields are required' });
        }

        const hashedPassword = await bcrypt.hash(password, 10)
        const userData = {
            name,
            email,
            password: hashedPassword
        }

        const newUser = new userModel(userData)
        const user = await newUser.save();

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET)
        res.json({ success: true, token, user: { name: user.name } })
    }
    catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}


export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.json({ success: false, message: 'All fields are required' });
        }
        const user = await userModel.findOne({ email });
        if (!user) {
            return res.json({ success: false, message: 'User not found' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (isMatch) {
            const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET)
            res.json({ success: true, token, user: { name: user.name } })
        }
        else {
            return res.json({ success: false, message: 'Invalid credentials' });
        }
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}


export const userCredits = async (req, res) => {
    try {
        const userId = req.userId;

        const user = await userModel.findById(userId);
        if (!user) {
            return res.json({ success: false, message: 'User not found' });
        }
        return res.json({ success: true, credits: user.creditBalance, user: { name: user.name } });
    } catch (error) {
        console.log(error)
        return res.json({ success: false, message: error.message })
    }
}


const razorpayInstance = new razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
})

export const paymentRazorpay = async (req, res) => {
    try {
        const { planId } = req.body;
        const userId = req.userId;
        const userData = await userModel.findById(userId);

        if (!userId || !planId) {
            return res.json({ success: false, message: 'Missing details' });
        }

        let credits, plan, amount, date

        switch (planId) {
            case "Basic":
                plan = "Basic"
                credits = 100
                amount = 10
                break;
            case "Advanced":
                plan = "Advanced"
                credits = 500
                amount = 50
                break;
            case "Business":
                plan = "Business"
                credits = 5000
                amount = 250
                break;
            default:
                return res.json({ success: false, message: 'Invalid plan selected' });
        }

        date = Date.now()

        const transactionData = { userId, plan, credits, amount, date }
        const newTransaction = await transactionModel.create(transactionData);

        const options = {
            amount: amount * 100,
            currency: process.env.CURRENCY,
            receipt: newTransaction._id
        }
        // await razorpayInstance.orders.create(options,(error,order)=>{
        //     if(error){
        //         console.log(error)
        //         return res.json({success:false,message:error});
        //     }
        //         return res.json({success:true,order});

        // })
        const order = await razorpayInstance.orders.create(options);

        return res.json({ success: true, order });
    } catch (error) {
        console.log(error)
        return res.json({ success: false, message: error.message })
    }
}




export const verifyRazorpay = async (req, res) => {
    try {
        const { razorpay_order_id } = req.body;
        const orderInfo = await razorpayInstance.orders.fetch(razorpay_order_id);

        if (orderInfo.status === 'paid') {
            const transactionData = await transactionModel.findById(orderInfo.receipt);

            if (transactionData.payment) {
                return res.json({ success: false, message: 'Transaction already processed' });
            }

            const userData = await userModel.findById(transactionData.userId);

            const creditBalance = userData.creditBalance + transactionData.credits;
            await userModel.findByIdAndUpdate(userData._id, { creditBalance });
            await transactionModel.findByIdAndUpdate(transactionData._id, { payment: true });

            return res.json({ success: true, message: 'Credits added' });
        }
        else {
            return res.json({ success: false, message: 'Payment Failed' });
        }
    } catch (error) {
        console.log(error)
        return res.json({ success: false, message: error.message })
    }
}