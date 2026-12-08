import * as hoadonService from "../services/HoaDonService.js";

export const createHD = async (req, res) => {
  try {
    const { MaKH, TongTien, items } = req.body;
    const result = await hoadonService.createHoaDon(MaKH, TongTien, items);
    res.status(201).json(result);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
