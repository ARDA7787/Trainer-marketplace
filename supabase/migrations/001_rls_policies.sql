-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE trainer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- Users policies
CREATE POLICY "Users can view their own profile" ON users
  FOR SELECT USING (auth.uid()::text = id);

CREATE POLICY "Users can update their own profile" ON users
  FOR UPDATE USING (auth.uid()::text = id);

CREATE POLICY "Admins can view all users" ON users
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid()::text AND role = 'ADMIN')
  );

-- Trainer Profiles policies
CREATE POLICY "Anyone can view active trainer profiles" ON trainer_profiles
  FOR SELECT USING (is_active = true);

CREATE POLICY "Trainers can view their own profile" ON trainer_profiles
  FOR SELECT USING (auth.uid()::text = user_id);

CREATE POLICY "Trainers can update their own profile" ON trainer_profiles
  FOR UPDATE USING (auth.uid()::text = user_id);

CREATE POLICY "Authenticated users can create trainer profile" ON trainer_profiles
  FOR INSERT WITH CHECK (auth.uid()::text = user_id);

-- Bookings policies
CREATE POLICY "Clients can view their own bookings" ON bookings
  FOR SELECT USING (auth.uid()::text = client_id);

CREATE POLICY "Trainers can view bookings for their sessions" ON bookings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM trainer_profiles 
      WHERE id = bookings.trainer_id 
      AND user_id = auth.uid()::text
    )
  );

CREATE POLICY "Clients can create bookings" ON bookings
  FOR INSERT WITH CHECK (auth.uid()::text = client_id);

CREATE POLICY "Trainers can update booking status" ON bookings
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM trainer_profiles 
      WHERE id = bookings.trainer_id 
      AND user_id = auth.uid()::text
    )
  );

CREATE POLICY "Clients can cancel their own bookings" ON bookings
  FOR UPDATE USING (
    auth.uid()::text = client_id 
    AND status IN ('PENDING', 'CONFIRMED')
  );

-- Payments policies
CREATE POLICY "Users can view their own payments" ON payments
  FOR SELECT USING (auth.uid()::text = user_id);

CREATE POLICY "Admins can view all payments" ON payments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid()::text AND role = 'ADMIN')
  );

-- Reviews policies
CREATE POLICY "Anyone can view visible reviews" ON reviews
  FOR SELECT USING (is_visible = true);

CREATE POLICY "Authors can view their own reviews" ON reviews
  FOR SELECT USING (auth.uid()::text = author_id);

CREATE POLICY "Authors can create reviews for completed bookings" ON reviews
  FOR INSERT WITH CHECK (
    auth.uid()::text = author_id
    AND EXISTS (
      SELECT 1 FROM bookings 
      WHERE id = booking_id 
      AND client_id = auth.uid()::text 
      AND status = 'COMPLETED'
    )
  );

CREATE POLICY "Admins can moderate reviews" ON reviews
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid()::text AND role = 'ADMIN')
  );
