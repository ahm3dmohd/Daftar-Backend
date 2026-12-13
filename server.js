// imports
const connectToDB = require('./config/db.js')
const express = require("express") //importing express package
const app = express() // creates a express application
const dotenv = require("dotenv").config() //this allows me to use my .env values in this file
const morgan = require('morgan')
const cors = require('cors')
const { standardLimiter } = require('./middleware/rateLimiters')

// Routes Import
const authRoutes = require('./routes/auth.routes')
const categoryRoutes = require('./routes/category.routes')
const productRoutes = require('./routes/product.routes')
const stockMovementRoutes = require('./routes/stockMovement.routes')
const dashboardRoutes = require('./routes/dashboard.routes')
const posRoutes = require('./routes/pos.routes.js')
const roleRoutes = require('./routes/role.routes')
const companyRoutes = require('./routes/company.routes')
const orderRoutes = require('./routes/order.routes')
const employeeRoutes = require('./routes/employee.routes')
const companySettingsRoutes = require('./routes/companySettings.routes')


// Middleware
app.use(
    cors({
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
    })
);
app.use(express.json())
app.use(morgan('dev'))
app.use(standardLimiter)



// Routes
app.use('/auth',authRoutes)
app.use('/categories', categoryRoutes)
app.use('/products', productRoutes)
app.use('/stock-movements', stockMovementRoutes)
app.use('/dashboard', dashboardRoutes)
app.use('/pos', posRoutes)
app.use('/roles', roleRoutes)
app.use('/companies', companyRoutes)
app.use('/orders', orderRoutes)
app.use('/employees', employeeRoutes)
app.use('/company-settings', companySettingsRoutes)

// unknown URL
app.use((req, res) => {
    res.status(404).json({ message: "Route not found." })
})

// anything that crashed, including bad JSON in the body
app.use((err, req, res, next) => {
    console.error(err)
    res.status(err.status || 500).json({ message: err.status ? err.message : "Internal Server Error" })
})


// connect to database and listen on Port 3000
async function startServer() {
    const PORT = process.env.PORT || 3000;
    await connectToDB();

    app.listen(PORT, () => {
        console.log(`App is running on port ${PORT}`);
    });
}
startServer();