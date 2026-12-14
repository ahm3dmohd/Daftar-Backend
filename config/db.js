const mongoose = require("mongoose")
const dns = require('dns')
dns.setServers(['8.8.8.8', '1.1.1.1'])
async function connectToDB(){ //connection to the database
    try{
        const connection = await mongoose.connect(process.env.MONGODB_URI)
        console.log(`Connected to Database: ${connection.connection.name}`);
    }
    catch(error){
        console.log("Error Occured",error)
        process.exit(1) // no database, so stop instead of running broken
    }
}

module.exports = connectToDB