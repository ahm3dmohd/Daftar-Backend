const Company = require("../models/Company");

async function requireCompany(req, res, next) {
  try {
    let company;

    if (req.user.is_superuser) {
      // platform admin has no company, they pick one first (saved in their token)
      if (!req.selectedCompanyId) {
        return res.status(400).json({ message: "Select a company first." });
      }
      company = await Company.findById(req.selectedCompanyId);
    } else {
      // employees always use their own company, already loaded by loadUser
      company = req.user.company_id;
    }

    if (!company) {
      return res.status(403).json({ message: "No company found for this user." });
    }

    if (company.status !== "active") {
      return res.status(403).json({ message: "This company is not active." });
    }

    // routes use req.companyId to only touch this company's data
    req.company = company;
    req.companyId = company._id;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

module.exports = requireCompany;
