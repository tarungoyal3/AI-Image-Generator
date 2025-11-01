import mongoose from "mongoose";

const transactonSchema = new mongoose.Schema({
    userId:{type:String,required:true},
    plan:{type:String,required:true},
    amount:{type:Number,required:true},
    credits:{type:Number,required:true},
    payment:{type:Boolean,default:false},
    date:{type:Date}
})

const transactionModel = mongoose.models.transaction || mongoose.model('transaction', transactonSchema);

export default transactionModel;